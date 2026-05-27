// State variables
let students = [];
let activeStudentId = null;

// DOM Elements
const elId = document.getElementById('student-id');
const elName = document.getElementById('student-name');
const elAge = document.getElementById('student-age');
const elCourse = document.getElementById('student-course');
const elMarks = document.getElementById('student-marks');

const btnNew = document.getElementById('btn-new');
const btnCreate = document.getElementById('btn-create');
const btnUpdate = document.getElementById('btn-update');
const btnDelete = document.getElementById('btn-delete');

const lookupId = document.getElementById('lookup-id');
const lookupName = document.getElementById('lookup-name');
const btnLookup = document.getElementById('btn-lookup');
const lookupResult = document.getElementById('lookup-result');

const lookupOutId = document.getElementById('lookup-out-id');
const lookupOutName = document.getElementById('lookup-out-name');
const lookupOutAge = document.getElementById('lookup-out-age');
const lookupOutCourse = document.getElementById('lookup-out-course');
const lookupOutMarks = document.getElementById('lookup-out-marks');
const lookupOutAttRate = document.getElementById('lookup-out-att-rate');

const dirSearchInput = document.getElementById('dir-search-input');
const dirSortSelect = document.getElementById('dir-sort-select');
const studentTableBody = document.getElementById('student-table-body');

const attStudentSelect = document.getElementById('att-student-id');
const attDate = document.getElementById('att-date');
const attStatus = document.getElementById('att-status');
const btnMarkAttendance = document.getElementById('btn-mark-attendance');
const attRepTitle = document.getElementById('att-rep-title');
const attRepRate = document.getElementById('att-rep-rate');
const attRepPresent = document.getElementById('att-rep-present');
const attRepAbsent = document.getElementById('att-rep-absent');
const attRepHistory = document.getElementById('att-rep-history');

const queueStudentId = document.getElementById('queue-student-id');
const queueRequestType = document.getElementById('queue-request-type');
const queueDetails = document.getElementById('queue-details');
const btnEnqueue = document.getElementById('btn-enqueue');
const btnDequeue = document.getElementById('btn-dequeue');
const queueContainer = document.getElementById('queue-container');

const btnUndo = document.getElementById('btn-undo');
const stackContainer = document.getElementById('stack-container');

const statTotalStudents = document.getElementById('stat-total-students');
const statAvgAttendance = document.getElementById('stat-avg-attendance');
const statQueueSize = document.getElementById('stat-queue-size');
const statStackSize = document.getElementById('stat-stack-size');

const alertBanner = document.getElementById('alert-banner');
const alertIcon = document.getElementById('alert-icon');
const alertMessage = document.getElementById('alert-message');

// Initialize Today's Date
attDate.value = new Date().toISOString().substring(0, 10);

// Alert Notification
let alertTimeout;
function showAlert(message, type = "success") {
    clearTimeout(alertTimeout);
    alertMessage.textContent = message;
    alertBanner.className = `alert-banner show ${type}`;
    
    // Set appropriate icon
    if (type === "success") {
        alertIcon.className = "fa-solid fa-circle-check";
    } else if (type === "danger") {
        alertIcon.className = "fa-solid fa-circle-xmark";
    } else if (type === "warning") {
        alertIcon.className = "fa-solid fa-triangle-exclamation";
    }

    alertTimeout = setTimeout(() => {
        alertBanner.classList.remove('show');
    }, 4000);
}

// ----------------- API Calls & UI Sync -----------------

// Fetch and Render Students
async function fetchStudents() {
    try {
        let url = '/api/students';
        const sortVal = dirSortSelect.value;
        const searchVal = dirSearchInput.value.trim();

        // If there's a general search query, search using the search endpoint
        if (searchVal) {
            url = `/api/students/search?query=${encodeURIComponent(searchVal)}`;
        } else if (sortVal) {
            const [field, order] = sortVal.split('-');
            url = `/api/students?sort_by=${field}&order=${order}`;
        }

        const res = await fetch(url);
        if (!res.ok) throw new Error("Failed to fetch students data");
        students = await res.json();
        
        renderStudentsTable(students);
        updateAttendanceDropdown(students);
        updateOverallStats(students);
    } catch (err) {
        console.error(err);
        showAlert(err.message, "danger");
    }
}

// Render Students Table Rows
function renderStudentsTable(studentList) {
    studentTableBody.innerHTML = '';
    if (studentList.length === 0) {
        studentTableBody.innerHTML = `
            <tr>
                <td colspan="6" class="empty-state" style="padding: 2rem 0;">
                    <i class="fa-solid fa-users-slash"></i>
                    No student records found.
                </td>
            </tr>
        `;
        return;
    }

    studentList.forEach(s => {
        // Calculate attendance rate if any
        let attRate = "0.0%";
        if (s.attendance && s.attendance.length > 0) {
            const present = s.attendance.filter(r => r.status === "Present").length;
            attRate = ((present / s.attendance.length) * 100).toFixed(1) + "%";
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td style="font-weight: 600; color: var(--primary);">${s.id}</td>
            <td>${s.name}</td>
            <td>${s.age}</td>
            <td>${s.course}</td>
            <td style="font-weight: 500;">${s.marks}%</td>
            <td><span class="badge ${parseFloat(attRate) >= 75 ? 'present' : 'absent'}">${attRate}</span></td>
        `;
        
        row.addEventListener('click', () => selectStudent(s));
        studentTableBody.appendChild(row);
    });
}

// Update the Attendance Select element with current students
function updateAttendanceDropdown(studentList) {
    const currentVal = attStudentSelect.value;
    attStudentSelect.innerHTML = '<option value="">-- Choose Student --</option>';
    
    studentList.forEach(s => {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = `${s.id} - ${s.name}`;
        attStudentSelect.appendChild(opt);
    });
    
    if (currentVal && studentList.some(s => s.id == currentVal)) {
        attStudentSelect.value = currentVal;
    }
}

// Calculate and render top header stats
function updateOverallStats(studentList) {
    // Total Students
    statTotalStudents.textContent = studentList.length;

    // Attendance Average
    let totalClasses = 0;
    let totalPresent = 0;
    studentList.forEach(s => {
        if (s.attendance) {
            totalClasses += s.attendance.length;
            totalPresent += s.attendance.filter(r => r.status === "Present").length;
        }
    });
    
    const avgRate = totalClasses > 0 ? ((totalPresent / totalClasses) * 100).toFixed(1) : 0;
    statAvgAttendance.textContent = avgRate + "%";
}

// Select Student to load into Left Form
function selectStudent(student) {
    activeStudentId = student.id;
    elId.value = student.id;
    elId.disabled = true; // Disable ID modification on edit
    elName.value = student.name;
    elAge.value = student.age;
    elCourse.value = student.course;
    elMarks.value = student.marks;
    
    // Highlight visual effect on form
    const formSection = document.getElementById('student-form-section');
    formSection.style.borderColor = 'rgba(56, 189, 248, 0.4)';
    setTimeout(() => {
        formSection.style.borderColor = 'var(--card-border)';
    }, 800);

    // Sync with attendance selection too
    attStudentSelect.value = student.id;
    fetchAttendanceReport(student.id);

    showAlert(`Loaded student ID ${student.id} details.`, "success");
}

// Reset CRUD form
function clearForm() {
    activeStudentId = null;
    elId.value = '';
    elId.disabled = false;
    elName.value = '';
    elAge.value = '';
    elCourse.value = '';
    elMarks.value = '';
    document.getElementById('student-form-section').style.borderColor = 'var(--card-border)';
}

// ----------------- CRUD Action Handlers -----------------

// Create Student (Add Button)
async function createStudent() {
    const id = parseInt(elId.value);
    const name = elName.value.trim();
    const age = parseInt(elAge.value);
    const course = elCourse.value.trim();
    const marks = parseFloat(elMarks.value);

    // Basic UI Validation
    if (!id || !name || !age || !course || isNaN(marks)) {
        showAlert("Please fill in all student form fields.", "danger");
        return;
    }

    try {
        const res = await fetch('/api/students', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, name, age, course, marks })
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.detail || "Error adding student record.");
        }

        showAlert(`Successfully registered student ${data.name} (ID: ${data.id})!`, "success");
        clearForm();
        fetchStudents();
    } catch (err) {
        showAlert(err.message, "danger");
    }
}

// Update Student
async function updateStudent() {
    if (!activeStudentId) {
        showAlert("Please select a student from the Directory to update.", "warning");
        return;
    }

    const name = elName.value.trim();
    const age = parseInt(elAge.value);
    const course = elCourse.value.trim();
    const marks = parseFloat(elMarks.value);

    if (!name || !age || !course || isNaN(marks)) {
        showAlert("Please fill in all student form fields.", "danger");
        return;
    }

    try {
        const res = await fetch(`/api/students/${activeStudentId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, age, course, marks })
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.detail || "Error updating student record.");
        }

        showAlert(`Successfully updated details for student ID ${data.id}!`, "success");
        clearForm();
        fetchStudents();
    } catch (err) {
        showAlert(err.message, "danger");
    }
}

// Delete Student
async function deleteStudent() {
    if (!activeStudentId) {
        showAlert("Please select a student from the Directory to delete.", "warning");
        return;
    }

    if (!confirm(`Are you sure you want to delete Student ID ${activeStudentId}?`)) {
        return;
    }

    try {
        const res = await fetch(`/api/students/${activeStudentId}`, {
            method: 'DELETE'
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.detail || "Error deleting student record.");
        }

        showAlert(`Deleted student ${data.name} (ID: ${data.id}). Pushed to Deletion Stack.`, "warning");
        clearForm();
        fetchStudents();
        fetchStack(); // Refresh deletion history tab
    } catch (err) {
        showAlert(err.message, "danger");
    }
}

// Exact Lookup Search (Requires Student Name AND Student ID)
async function lookupStudentDetails() {
    const lId = parseInt(lookupId.value);
    const lName = lookupName.value.trim();

    if (!lId || !lName) {
        showAlert("Both Student ID and Student Name are required for Exact Lookup.", "danger");
        return;
    }

    try {
        const res = await fetch(`/api/students/lookup?student_id=${lId}&name=${encodeURIComponent(lName)}`);
        const data = await res.json();
        
        if (!res.ok) {
            lookupResult.classList.remove('active');
            throw new Error(data.detail || "Student record not found matching criteria.");
        }

        // Calculate attendance rate
        let attRate = "0.0%";
        if (data.attendance && data.attendance.length > 0) {
            const present = data.attendance.filter(r => r.status === "Present").length;
            attRate = ((present / data.attendance.length) * 100).toFixed(1) + "%";
        }

        // Populate fields
        lookupOutId.textContent = data.id;
        lookupOutName.textContent = data.name;
        lookupOutAge.textContent = data.age;
        lookupOutCourse.textContent = data.course;
        lookupOutMarks.textContent = data.marks + "%";
        lookupOutAttRate.textContent = attRate;

        lookupResult.classList.add('active');
        showAlert(`Details found for ${data.name}!`, "success");
    } catch (err) {
        showAlert(err.message, "danger");
    }
}

// ----------------- Attendance Management -----------------

async function fetchAttendanceReport(studentId) {
    if (!studentId) {
        attRepTitle.textContent = "Attendance Summary";
        attRepRate.textContent = "0%";
        attRepPresent.textContent = "0";
        attRepAbsent.textContent = "0";
        attRepHistory.innerHTML = `
            <div class="empty-state" style="padding: 1.5rem 0;">
                <i class="fa-solid fa-list-check" style="font-size: 1.2rem;"></i>
                No records loaded
            </div>
        `;
        return;
    }

    try {
        const res = await fetch(`/api/students/${studentId}/attendance/report`);
        if (!res.ok) throw new Error("Could not load attendance report.");
        const report = await res.json();

        // Update UI
        attRepTitle.textContent = `Report: ${report.student_name} (${report.student_id})`;
        attRepRate.textContent = report.attendance_rate + "%";
        attRepPresent.textContent = report.present_count;
        attRepAbsent.textContent = report.absent_count;

        // Populate List
        attRepHistory.innerHTML = '';
        if (report.history.length === 0) {
            attRepHistory.innerHTML = `
                <div class="empty-state" style="padding: 1.5rem 0;">
                    <i class="fa-solid fa-list-check" style="font-size: 1.2rem;"></i>
                    No attendance dates recorded.
                </div>
            `;
            return;
        }

        // Show logs in reverse date order
        [...report.history].reverse().forEach(record => {
            const item = document.createElement('div');
            item.className = 'att-history-item';
            item.innerHTML = `
                <span>${record.date}</span>
                <span class="badge ${record.status === 'Present' ? 'present' : 'absent'}">${record.status}</span>
            `;
            attRepHistory.appendChild(item);
        });
    } catch (err) {
        console.error(err);
        showAlert(err.message, "danger");
    }
}

async function markStudentAttendance() {
    const studentId = parseInt(attStudentSelect.value);
    const dateVal = attDate.value;
    const statusVal = attStatus.value;

    if (!studentId) {
        showAlert("Please select a student to record attendance.", "warning");
        return;
    }

    try {
        const res = await fetch(`/api/students/${studentId}/attendance`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date: dateVal, status: statusVal })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Error saving attendance.");

        showAlert(`Recorded ${statusVal} for student ID ${studentId} on ${dateVal}`, "success");
        fetchAttendanceReport(studentId);
        fetchStudents(); // Updates overall rate calculations
    } catch (err) {
        showAlert(err.message, "danger");
    }
}

// ----------------- Request Queue (FIFO) -----------------

async function fetchQueue() {
    try {
        const res = await fetch('/api/queue');
        if (!res.ok) throw new Error("Failed to load requests queue.");
        const queueList = await res.json();

        statQueueSize.textContent = queueList.length;
        renderQueueList(queueList);
    } catch (err) {
        console.error(err);
    }
}

function renderQueueList(queueList) {
    queueContainer.innerHTML = '';
    if (queueList.length === 0) {
        queueContainer.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-clipboard-check"></i>
                No pending requests.
            </div>
        `;
        return;
    }

    queueList.forEach((req, idx) => {
        const item = document.createElement('div');
        item.className = 'queue-item';
        
        // Highlight the front of the queue (FIFO - index 0 is processed next)
        const isNext = idx === 0;
        if (isNext) {
            item.style.borderColor = 'rgba(139, 92, 246, 0.4)';
            item.style.background = 'rgba(139, 92, 246, 0.04)';
        }

        item.innerHTML = `
            <div class="item-main">
                <div class="item-title">${req.request_type} ${isNext ? '<span class="badge present" style="background: rgba(139, 92, 246, 0.1); color: var(--info); border-color: rgba(139, 92, 246, 0.2);">NEXT</span>' : ''}</div>
                <div class="item-meta">Student: ${req.student_name} (ID: ${req.student_id})</div>
                <div class="item-meta" style="color: var(--text-primary); margin-top: 0.25rem;">Details: "${req.details}"</div>
            </div>
            <div style="font-size: 0.75rem; color: var(--text-muted); text-align: right;">
                #${req.request_id}<br>${req.timestamp.split(' ')[1]}
            </div>
        `;
        queueContainer.appendChild(item);
    });
}

async function enqueueRequest() {
    const studentId = parseInt(queueStudentId.value);
    const reqType = queueRequestType.value;
    const details = queueDetails.value.trim();

    if (!studentId || !details) {
        showAlert("Student ID and details are required to submit a request.", "danger");
        return;
    }

    try {
        const res = await fetch('/api/queue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_id: studentId, request_type: reqType, details })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Error submitting request.");

        showAlert(`Submitted request #${data.request_id} into the processing queue.`, "success");
        queueStudentId.value = '';
        queueDetails.value = '';
        fetchQueue();
    } catch (err) {
        showAlert(err.message, "danger");
    }
}

async function processRequest() {
    try {
        const res = await fetch('/api/queue/process', { method: 'POST' });
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.detail || "No requests available in queue.");

        showAlert(`Processed support request #${data.request_id} for ${data.student_name}.`, "info");
        fetchQueue();
    } catch (err) {
        showAlert(err.message, "danger");
    }
}

// ----------------- Deletion Stack (LIFO) -----------------

async function fetchStack() {
    try {
        const res = await fetch('/api/stack');
        if (!res.ok) throw new Error("Failed to load deleted history stack.");
        const stackList = await res.json();

        statStackSize.textContent = stackList.length;
        renderStackList(stackList);
    } catch (err) {
        console.error(err);
    }
}

function renderStackList(stackList) {
    stackContainer.innerHTML = '';
    if (stackList.length === 0) {
        stackContainer.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-clock-rotate-left"></i>
                No deletion history.
            </div>
        `;
        return;
    }

    stackList.forEach((s, idx) => {
        const item = document.createElement('div');
        item.className = 'stack-item';
        
        // Highlight top of stack (LIFO - index 0 is popped next)
        const isTop = idx === 0;
        if (isTop) {
            item.style.borderColor = 'rgba(245, 158, 11, 0.4)';
            item.style.background = 'rgba(245, 158, 11, 0.04)';
        }

        item.innerHTML = `
            <div class="item-main">
                <div class="item-title">${s.name} ${isTop ? '<span class="badge absent" style="background: rgba(245, 158, 11, 0.1); color: var(--warning); border-color: rgba(245, 158, 11, 0.2);">TOP</span>' : ''}</div>
                <div class="item-meta">ID: ${s.id} | Course: ${s.course} | Marks: ${s.marks}%</div>
            </div>
            <div style="font-size: 0.75rem; color: var(--text-muted);">
                LIFO Stack
            </div>
        `;
        stackContainer.appendChild(item);
    });
}

async function undoDeletion() {
    try {
        const res = await fetch('/api/students/undo', { method: 'POST' });
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.detail || "Undo stack is empty.");

        showAlert(`Successfully restored deleted student: ${data.name} (ID: ${data.id})!`, "success");
        fetchStudents();
        fetchStack();
    } catch (err) {
        showAlert(err.message, "danger");
    }
}

// ----------------- Tab Navigation & Init -----------------

// Tab Switch Listener
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const tabId = btn.getAttribute('data-tab');
        
        // Update button active state
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        // Update content view active state
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        document.getElementById(tabId).classList.add('active');
        
        // Fetch background tab specific details if needed
        if (tabId === 'stack-tab') fetchStack();
        if (tabId === 'queue-tab') fetchQueue();
    });
});

// Row sorting change listener
dirSortSelect.addEventListener('change', fetchStudents);

// Row search input keypress listener
let searchTimeout;
dirSearchInput.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(fetchStudents, 400); // Debounce search request
});

// Setup CRUD Button Listeners
btnNew.addEventListener('click', clearForm);
btnCreate.addEventListener('click', createStudent);
btnUpdate.addEventListener('click', updateStudent);
btnDelete.addEventListener('click', deleteStudent);
btnLookup.addEventListener('click', lookupStudentDetails);

// Setup Feature Button Listeners
btnMarkAttendance.addEventListener('click', markStudentAttendance);
btnEnqueue.addEventListener('click', enqueueRequest);
btnDequeue.addEventListener('click', processRequest);
btnUndo.addEventListener('click', undoDeletion);

// Dropdown change listener to sync details report
attStudentSelect.addEventListener('change', (e) => {
    fetchAttendanceReport(parseInt(e.target.value));
});

// Initial Page Load Executions
fetchStudents();
fetchStack();
fetchQueue();
clearForm();
