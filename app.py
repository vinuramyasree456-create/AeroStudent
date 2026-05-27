import os
import json
from collections import deque
from datetime import datetime
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, HTTPException, Query, status
from fastapi.responses import HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

app = FastAPI(title="AeroStudent Portal API")

# Define Data File for persistence
DATA_FILE = os.path.join(os.path.dirname(__file__), "data.json")

# In-Memory Data Structures
students_list: List[Dict[str, Any]] = []
undo_stack: List[Dict[str, Any]] = []
request_queue = deque()
request_id_counter = 1

# Load data on start
def load_data():
    global students_list, undo_stack, request_queue, request_id_counter
    if os.path.exists(DATA_FILE):
        try:
            with open(DATA_FILE, "r") as f:
                data = json.load(f)
                students_list = data.get("students", [])
                undo_stack = data.get("undo_stack", [])
                
                # Reconstruct the deque for request queue
                queue_items = data.get("request_queue", [])
                request_queue = deque(queue_items)
                
                request_id_counter = data.get("request_id_counter", 1)
        except Exception as e:
            print(f"Error loading data: {e}")

# Save data on changes
def save_data():
    try:
        data = {
            "students": students_list,
            "undo_stack": undo_stack,
            "request_queue": list(request_queue),
            "request_id_counter": request_id_counter
        }
        with open(DATA_FILE, "w") as f:
            json.dump(data, f, indent=4)
    except Exception as e:
        print(f"Error saving data: {e}")

# Pydantic Schemas for Input Validation
class StudentCreate(BaseModel):
    id: int = Field(..., description="Unique Student ID (positive integer)")
    name: str = Field(..., min_length=1, description="Student Name (non-empty)")
    age: int = Field(..., ge=5, le=100, description="Student Age (between 5 and 100)")
    course: str = Field(..., min_length=1, description="Course Name (non-empty)")
    marks: float = Field(..., ge=0.0, le=100.0, description="Marks (between 0 and 100)")

    @field_validator('name')
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Name cannot be empty or just whitespace.")
        # Allow letters, spaces, and standard punctuation (dots, hyphens)
        if not all(c.isalpha() or c.isspace() or c in ".-" for c in cleaned):
            raise ValueError("Name contains invalid characters.")
        return cleaned

    @field_validator('course')
    @classmethod
    def validate_course(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Course cannot be empty or just whitespace.")
        return cleaned

class StudentUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1)
    age: Optional[int] = Field(None, ge=5, le=100)
    course: Optional[str] = Field(None, min_length=1)
    marks: Optional[float] = Field(None, ge=0.0, le=100.0)

    @field_validator('name')
    @classmethod
    def validate_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Name cannot be empty or just whitespace.")
        if not all(c.isalpha() or c.isspace() or c in ".-" for c in cleaned):
            raise ValueError("Name contains invalid characters.")
        return cleaned

    @field_validator('course')
    @classmethod
    def validate_course(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Course cannot be empty or just whitespace.")
        return cleaned

class AttendanceMark(BaseModel):
    date: str = Field(None, description="Date in YYYY-MM-DD format (defaults to current date if empty)")
    status: str = Field(..., description="Attendance status: 'Present' or 'Absent'")

    @field_validator('status')
    @classmethod
    def validate_status(cls, v: str) -> str:
        status_val = v.strip().capitalize()
        if status_val not in ["Present", "Absent"]:
            raise ValueError("Status must be either 'Present' or 'Absent'")
        return status_val

    @field_validator('date')
    @classmethod
    def validate_date(cls, v: Optional[str]) -> str:
        if not v or not v.strip():
            return datetime.today().strftime("%Y-%m-%d")
        try:
            datetime.strptime(v.strip(), "%Y-%m-%d")
            return v.strip()
        except ValueError:
            raise ValueError("Date must be in YYYY-MM-DD format")

class RequestCreate(BaseModel):
    student_id: int = Field(..., description="Student ID filing the request")
    request_type: str = Field(..., min_length=1, description="Type of request, e.g., 'Grade Review'")
    details: str = Field(..., min_length=1, description="Details of the request")

# Initialize and load data on startup
load_data()

# ----------------- API Endpoints -----------------

# 1. Get All Students (With Optional Sorting)
@app.get("/api/students", response_model=List[Dict[str, Any]])
def get_students(
    sort_by: Optional[str] = Query(None, description="Field to sort by: 'id', 'name', or 'marks'"),
    order: str = Query("asc", description="Sorting order: 'asc' or 'desc'")
):
    results = list(students_list)
    if sort_by:
        sort_by_lower = sort_by.lower()
        if sort_by_lower not in ["id", "name", "marks"]:
            raise HTTPException(status_code=400, detail="Invalid sort field. Choose 'id', 'name', or 'marks'.")
        
        reverse_order = (order.lower() == "desc")
        
        # Sort helper to handle potential case insensitivity for string values
        def sort_key(student):
            val = student.get(sort_by_lower)
            if isinstance(val, str):
                return val.lower()
            return val

        results.sort(key=sort_key, reverse=reverse_order)
    return results

# 2. Search Students (General Search by Name or ID)
@app.get("/api/students/search", response_model=List[Dict[str, Any]])
def search_students(query: str = Query(..., min_length=1, description="Search query matching student ID or name")):
    query_str = query.strip().lower()
    results = []
    for s in students_list:
        if query_str in s["name"].lower() or query_str == str(s["id"]):
            results.append(s)
    return results

# 3. Exact Lookup (Requires BOTH Name and ID)
@app.get("/api/students/lookup", response_model=Dict[str, Any])
def lookup_student(
    student_id: int = Query(..., description="Exact student ID"),
    name: str = Query(..., description="Exact student Name (case-insensitive)")
):
    name_clean = name.strip().lower()
    for s in students_list:
        if s["id"] == student_id and s["name"].strip().lower() == name_clean:
            return s
    raise HTTPException(
        status_code=404, 
        detail=f"No student record found with ID '{student_id}' and Name '{name}' matching exactly."
    )

# 4. Create Student (Add Record)
@app.post("/api/students", response_model=Dict[str, Any], status_code=status.HTTP_201_CREATED)
def create_student(student: StudentCreate):
    # Check if student ID already exists
    for s in students_list:
        if s["id"] == student.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Student with ID {student.id} already exists."
            )
    
    # Create the student record (as a dictionary)
    new_student = {
        "id": student.id,
        "name": student.name,
        "age": student.age,
        "course": student.course,
        "marks": student.marks,
        "attendance": [] # Stores list of dicts: {"date": str, "status": str}
    }
    
    students_list.append(new_student)
    save_data()
    return new_student

# 5. Update Student Details
@app.put("/api/students/{student_id}", response_model=Dict[str, Any])
def update_student(student_id: int, student_data: StudentUpdate):
    for s in students_list:
        if s["id"] == student_id:
            if student_data.name is not None:
                s["name"] = student_data.name
            if student_data.age is not None:
                s["age"] = student_data.age
            if student_data.course is not None:
                s["course"] = student_data.course
            if student_data.marks is not None:
                s["marks"] = student_data.marks
            save_data()
            return s
            
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Student with ID {student_id} not found."
    )

# 6. Delete Student Record
@app.delete("/api/students/{student_id}", response_model=Dict[str, Any])
def delete_student(student_id: int):
    for idx, s in enumerate(students_list):
        if s["id"] == student_id:
            deleted_student = students_list.pop(idx)
            # Push onto the undo stack (LIFO)
            undo_stack.append(deleted_student)
            save_data()
            return deleted_student
            
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Student with ID {student_id} not found."
    )

# 7. Undo Deletion (Pop from Stack)
@app.post("/api/students/undo", response_model=Dict[str, Any])
def undo_delete():
    if not undo_stack:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No deleted student records available to restore."
        )
    
    restored_student = undo_stack.pop()
    
    # Check if there is already a student with this ID (edge case if a new student was created with the same ID)
    for s in students_list:
        if s["id"] == restored_student["id"]:
            # Generate a new unique ID to avoid conflict or refuse
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Cannot undo deletion. A new student with ID {restored_student['id']} already exists."
            )
            
    students_list.append(restored_student)
    save_data()
    return restored_student

# 8. View Deletion Stack
@app.get("/api/stack", response_model=List[Dict[str, Any]])
def get_undo_stack():
    # Return stack items in reverse (top of the stack / most recently deleted first)
    return list(reversed(undo_stack))

# 9. Attendance Management: Mark Attendance
@app.post("/api/students/{student_id}/attendance", response_model=Dict[str, Any])
def mark_attendance(student_id: int, att: AttendanceMark):
    for s in students_list:
        if s["id"] == student_id:
            # Check if attendance is already marked for this date
            existing_record = None
            for record in s["attendance"]:
                if record["date"] == att.date:
                    existing_record = record
                    break
            
            if existing_record:
                # Update status
                existing_record["status"] = att.status
            else:
                # Add new record
                s["attendance"].append({
                    "date": att.date,
                    "status": att.status
                })
            
            # Sort attendance by date
            s["attendance"].sort(key=lambda x: x["date"])
            save_data()
            return s
            
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Student with ID {student_id} not found."
    )

# 10. Attendance Management: View Report
@app.get("/api/students/{student_id}/attendance/report", response_model=Dict[str, Any])
def get_attendance_report(student_id: int):
    for s in students_list:
        if s["id"] == student_id:
            records = s["attendance"]
            total_days = len(records)
            present_days = sum(1 for r in records if r["status"] == "Present")
            absent_days = total_days - present_days
            
            rate = 0.0
            if total_days > 0:
                rate = round((present_days / total_days) * 100, 2)
                
            return {
                "student_id": s["id"],
                "student_name": s["name"],
                "total_classes": total_days,
                "present_count": present_days,
                "absent_count": absent_days,
                "attendance_rate": rate,
                "history": records
            }
            
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Student with ID {student_id} not found."
    )

# 11. Request Queue: Enqueue Request
@app.post("/api/queue", response_model=Dict[str, Any], status_code=status.HTTP_201_CREATED)
def enqueue_request(req: RequestCreate):
    global request_id_counter
    
    # Check if student exists
    student_name = "Unknown"
    for s in students_list:
        if s["id"] == req.student_id:
            student_name = s["name"]
            break
            
    new_request = {
        "request_id": request_id_counter,
        "student_id": req.student_id,
        "student_name": student_name,
        "request_type": req.request_type,
        "details": req.details,
        "status": "Pending",
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    }
    
    request_queue.append(new_request)
    request_id_counter += 1
    save_data()
    return new_request

# 12. Request Queue: Dequeue (Process Request)
@app.post("/api/queue/process", response_model=Dict[str, Any])
def process_request():
    if not request_queue:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No pending requests in the queue to process."
        )
    
    processed_req = request_queue.popleft() # FIFO Dequeue
    processed_req["status"] = "Processed"
    processed_req["processed_time"] = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    
    save_data()
    return processed_req

# 13. Request Queue: View Queue
@app.get("/api/queue", response_model=List[Dict[str, Any]])
def get_request_queue():
    return list(request_queue)

# Serve templates and static assets
TEMPLATES_DIR = os.path.join(os.path.dirname(__file__), "templates")
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")

# Make sure these folders exist
os.makedirs(TEMPLATES_DIR, exist_ok=True)
os.makedirs(STATIC_DIR, exist_ok=True)
os.makedirs(os.path.join(STATIC_DIR, "css"), exist_ok=True)
os.makedirs(os.path.join(STATIC_DIR, "js"), exist_ok=True)

# Mount static files
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

@app.get("/", response_class=HTMLResponse)
def read_index():
    index_file = os.path.join(TEMPLATES_DIR, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return HTMLResponse("<h2>Frontend template file templates/index.html is missing. Please create it.</h2>")
