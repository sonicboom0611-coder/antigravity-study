// DOM Elements
const themeToggleBtn = document.getElementById('theme-toggle');
const examForm = document.getElementById('exam-form');
const examNameInput = document.getElementById('exam-name');
const examDateInput = document.getElementById('exam-date');
const examCategorySelect = document.getElementById('exam-category');
const examListContainer = document.getElementById('exam-list');

// Stat Elements
const totalCountEl = document.getElementById('total-count');
const closestDdayEl = document.getElementById('closest-dday');

// Category labels and emojis translation mapping
const categoryMap = {
    korean: { label: '국어', emoji: '📕' },
    math: { label: '수학', emoji: '📘' },
    english: { label: '영어', emoji: '📗' },
    science: { label: '과학', emoji: '🔮' },
    social: { label: '사회', emoji: '📙' },
    others: { label: '기타', emoji: '📓' }
};

// State
let exams = [];

// Initialize App
function init() {
    loadTheme();
    loadExams();
    setupEventListeners();
    render();
}

// Setup Event Listeners
function setupEventListeners() {
    // Theme Toggle
    themeToggleBtn.addEventListener('click', toggleTheme);

    // Form Submit
    examForm.addEventListener('submit', handleFormSubmit);

    // Input Change to Clear Validation Errors
    examNameInput.addEventListener('input', () => clearError(examNameInput));
    examDateInput.addEventListener('input', () => clearError(examDateInput));

    // Delete Event Delegation
    examListContainer.addEventListener('click', handleListClick);
}

/* THEME MANAGEMENT */
function loadTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light-theme';
    document.body.className = savedTheme;
}

function toggleTheme() {
    if (document.body.classList.contains('light-theme')) {
        document.body.classList.replace('light-theme', 'dark-theme');
        localStorage.setItem('theme', 'dark-theme');
    } else {
        document.body.classList.replace('dark-theme', 'light-theme');
        localStorage.setItem('theme', 'light-theme');
    }
}

/* DATA MANAGEMENT (LOCALSTORAGE) */
function loadExams() {
    const savedExams = localStorage.getItem('exams');
    if (savedExams) {
        try {
            exams = JSON.parse(savedExams);
        } catch (e) {
            console.error('Failed to parse exams from localStorage', e);
            exams = [];
        }
    }
}

function saveExams() {
    localStorage.setItem('exams', JSON.stringify(exams));
}

/* DATE & D-DAY CALCULATIONS */
function getMidnightDate(dateObj) {
    const d = new Date(dateObj);
    d.setHours(0, 0, 0, 0);
    return d;
}

function getDiffDays(dateStr) {
    const today = getMidnightDate(new Date());
    const targetDate = getMidnightDate(new Date(dateStr));
    
    // Calculate difference in milliseconds and convert to days
    const diffTime = targetDate - today;
    return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

function getDDayStatus(diffDays) {
    if (diffDays < 0) {
        return {
            text: `D+${Math.abs(diffDays)}`,
            class: 'finished',
            isPast: true
        };
    } else if (diffDays === 0) {
        return {
            text: 'D-Day',
            class: 'urgent-soon',
            isPast: false
        };
    } else if (diffDays <= 3) {
        return {
            text: `D-${diffDays}`,
            class: 'urgent-soon',
            isPast: false
        };
    } else {
        return {
            text: `D-${diffDays}`,
            class: 'normal',
            isPast: false
        };
    }
}

/* SORTING LOGIC */
function sortExams() {
    exams.sort((a, b) => {
        const diffA = getDiffDays(a.date);
        const diffB = getDiffDays(b.date);
        
        const isPastA = diffA < 0;
        const isPastB = diffB < 0;
        
        // 1. Future/Today exams come before past exams
        if (isPastA && !isPastB) return 1;
        if (!isPastA && isPastB) return -1;
        
        // 2. If both are upcoming: sort ascending (closest first, e.g. D-Day, D-1, D-5)
        if (!isPastA && !isPastB) {
            return diffA - diffB;
        }
        
        // 3. If both are past: sort descending (most recent past exam first, e.g. D+1, D+5)
        return diffB - diffA;
    });
}

/* FORM VALIDATION & HANDLING */
function handleFormSubmit(e) {
    e.preventDefault();
    
    const name = examNameInput.value.trim();
    const date = examDateInput.value;
    const category = examCategorySelect.value;
    
    let isValid = true;
    
    // Validate Name
    if (!name) {
        showError(examNameInput);
        isValid = false;
    } else {
        clearError(examNameInput);
    }
    
    // Validate Date
    if (!date) {
        showError(examDateInput);
        isValid = false;
    } else {
        clearError(examDateInput);
    }
    
    if (!isValid) return;
    
    // Add new exam
    const newExam = {
        id: 'exam_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        name: name,
        date: date,
        category: category
    };
    
    exams.push(newExam);
    saveExams();
    render();
    
    // Reset Form
    examForm.reset();
}

function showError(inputEl) {
    const group = inputEl.parentElement;
    group.classList.add('invalid');
}

function clearError(inputEl) {
    const group = inputEl.parentElement;
    group.classList.remove('invalid');
}

/* LIST OPERATIONS */
function handleListClick(e) {
    // Find closest delete button
    const deleteBtn = e.target.closest('.delete-btn');
    if (!deleteBtn) return;
    
    const examItem = deleteBtn.closest('.exam-item');
    if (!examItem) return;
    
    const examId = examItem.dataset.id;
    
    // Delete from state and save
    exams = exams.filter(exam => exam.id !== examId);
    saveExams();
    
    // Re-render
    render();
}

/* RENDER FUNCTIONS */
function updateDashboard() {
    // 1. Total count
    totalCountEl.textContent = exams.length;
    
    // 2. Closest upcoming exam D-day
    const upcomingExams = exams
        .map(exam => ({ ...exam, diff: getDiffDays(exam.date) }))
        .filter(exam => exam.diff >= 0);
        
    if (upcomingExams.length === 0) {
        closestDdayEl.textContent = '없음';
        closestDdayEl.parentElement.parentElement.classList.remove('urgent-alert');
    } else {
        // Since exams are already sorted chronologically in render(), 
        // the first item in upcomingExams is the closest one.
        const closest = upcomingExams[0];
        const status = getDDayStatus(closest.diff);
        closestDdayEl.textContent = `${status.text}`;
        
        // Add a gentle pulse glow class to dashboard card if D-Day is <= 3 days
        const dashboardCard = document.getElementById('stat-closest-exam');
        if (closest.diff <= 3) {
            dashboardCard.classList.add('urgent');
        } else {
            dashboardCard.classList.remove('urgent');
        }
    }
}

function render() {
    // Sort before rendering
    sortExams();
    
    // Update top dashboard counters
    updateDashboard();
    
    // Clear list container
    examListContainer.innerHTML = '';
    
    if (exams.length === 0) {
        // Show empty state
        examListContainer.innerHTML = `
            <div class="empty-state">
                <span class="empty-emoji">📝</span>
                <p>등록된 시험 일정이 없습니다.<br>새로운 일정을 등록하고 공부 계획을 세워보세요!</p>
            </div>
        `;
        return;
    }
    
    // Render each exam item
    exams.forEach(exam => {
        const diffDays = getDiffDays(exam.date);
        const status = getDDayStatus(diffDays);
        const catInfo = categoryMap[exam.category] || categoryMap.others;
        
        // Format Date beautifully: YYYY.MM.DD (Day of the Week)
        const dateObj = new Date(exam.date);
        const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const date = String(dateObj.getDate()).padStart(2, '0');
        const day = weekdays[dateObj.getDay()];
        const formattedDate = `${year}년 ${month}월 ${date}일 (${day})`;
        
        // Create element
        const itemEl = document.createElement('div');
        itemEl.className = `exam-item ${exam.category} ${status.class} ${diffDays < 0 ? 'finished' : ''}`;
        itemEl.dataset.id = exam.id;
        
        itemEl.innerHTML = `
            <div class="exam-main-info">
                <span class="category-badge">${catInfo.label} ${catInfo.emoji}</span>
                <span class="exam-title-text">${escapeHTML(exam.name)}</span>
                <span class="exam-date-text">📅 ${formattedDate}</span>
            </div>
            <div class="dday-badge-container">
                <span class="dday-badge">${status.text}</span>
                <button class="delete-btn" aria-label="일정 삭제">
                    <!-- Trash Icon -->
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6"></path>
                    </svg>
                </button>
            </div>
        `;
        
        examListContainer.appendChild(itemEl);
    });
}

// Utility to escape HTML and prevent XSS
function escapeHTML(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Run App on Load
document.addEventListener('DOMContentLoaded', init);
