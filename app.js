/**
 * Classroom Seat Picker - Core Application Logic
 */

document.addEventListener('DOMContentLoaded', () => {
  // ==========================================================================
  // Application State
  // ==========================================================================
  let students = [];
  let rows = 5;
  let cols = 6;
  let lockedSeats = new Map(); // seatIndex -> studentName
  let assignedSeats = []; // Array of size (rows * cols), stores studentName or null
  let lockMode = false;
  let theme = 'dark';

  // ==========================================================================
  // DOM Elements
  // ==========================================================================
  const studentInput = document.getElementById('student-input');
  const gridRowsInput = document.getElementById('grid-rows');
  const gridColsInput = document.getElementById('grid-cols');
  const lockModeToggle = document.getElementById('lock-mode-toggle');
  const drawModeRadios = document.getElementsByName('draw-mode');
  
  const btnShuffle = document.getElementById('btn-shuffle');
  const btnReset = document.getElementById('btn-reset');
  const btnCapture = document.getElementById('btn-capture');
  const btnThemeToggle = document.getElementById('btn-theme-toggle');
  
  const studentCountSpan = document.getElementById('student-count');
  const seatCountSpan = document.getElementById('seat-count');
  const unassignedCountSpan = document.getElementById('unassigned-count');
  const lockedCountSpan = document.getElementById('locked-count');
  
  const gridContainer = document.getElementById('classroom-grid-container');
  const captureArea = document.getElementById('classroom-capture-area');
  
  // Student Lock Modal Elements
  const lockModal = document.getElementById('student-select-modal');
  const modalStudentList = document.getElementById('modal-student-list');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnReleaseLock = document.getElementById('btn-release-lock');
  
  // Roulette Modal Elements
  const rouletteModal = document.getElementById('roulette-modal');
  const rouletteTargetSeatLabel = document.getElementById('roulette-target-seat-label');
  const rouletteStrip = document.getElementById('roulette-strip-element');
  const rouletteMessage = document.getElementById('roulette-message');

  let activeLockSeatIndex = null; // Track which seat is being configured in the lock modal

  // ==========================================================================
  // Initialization
  // ==========================================================================
  function init() {
    loadSettings();
    setupEventListeners();
    updateStudentList();
    renderGrid();
    updateThemeUI();
    lucide.createIcons();
  }

  // ==========================================================================
  // LocalStorage / Settings Management
  // ==========================================================================
  function loadSettings() {
    const savedStudents = localStorage.getItem('seatpicker_students');
    const savedRows = localStorage.getItem('seatpicker_rows');
    const savedCols = localStorage.getItem('seatpicker_cols');
    const savedLocked = localStorage.getItem('seatpicker_locked');
    const savedTheme = localStorage.getItem('seatpicker_theme');

    if (savedStudents !== null) {
      studentInput.value = savedStudents;
    } else {
      // Default placeholder students
      studentInput.value = '김민준, 이서연, 박예준, 최지원, 정도윤, 강서윤, 조시우, 윤하은, 장지호, 임지우, 한주원, 오수아, 서건우, 신윤아, 권우진, 황민서, 안선우, 송현우, 전서현, 유민재';
    }

    if (savedRows !== null) {
      rows = parseInt(savedRows, 10);
      gridRowsInput.value = rows;
    }
    
    if (savedCols !== null) {
      cols = parseInt(savedCols, 10);
      gridColsInput.value = cols;
    }

    if (savedLocked !== null) {
      try {
        const parsed = JSON.parse(savedLocked);
        lockedSeats = new Map(Object.entries(parsed).map(([k, v]) => [parseInt(k, 10), v]));
      } catch (e) {
        console.error('Error parsing locked seats:', e);
        lockedSeats = new Map();
      }
    }

    if (savedTheme !== null) {
      theme = savedTheme;
      document.body.className = theme === 'dark' ? 'dark-theme' : 'light-theme';
    }
    
    // Initialize empty assigned array
    assignedSeats = Array(rows * cols).fill(null);
    // Populate assignedSeats with locked seats
    lockedSeats.forEach((name, idx) => {
      if (idx < rows * cols) {
        assignedSeats[idx] = name;
      }
    });
  }

  function saveSettings() {
    localStorage.setItem('seatpicker_students', studentInput.value);
    localStorage.setItem('seatpicker_rows', rows);
    localStorage.setItem('seatpicker_cols', cols);
    
    // Convert Map to plain object for JSON storage
    const obj = {};
    lockedSeats.forEach((v, k) => { obj[k] = v; });
    localStorage.setItem('seatpicker_locked', JSON.stringify(obj));
    localStorage.setItem('seatpicker_theme', theme);
  }

  // ==========================================================================
  // Core Helpers
  // ==========================================================================
  function parseStudentNames() {
    const text = studentInput.value;
    return text
      .split(/[\n,]+/)
      .map(name => name.trim())
      .filter(name => name.length > 0);
  }

  function updateStudentList() {
    students = parseStudentNames();
    studentCountSpan.textContent = students.length;
    seatCountSpan.textContent = rows * cols;
    
    // Clean up locked seats if student is deleted from the roster
    let lockedChanged = false;
    lockedSeats.forEach((name, idx) => {
      if (!students.includes(name) || idx >= rows * cols) {
        lockedSeats.delete(idx);
        if (assignedSeats[idx] === name) {
          assignedSeats[idx] = null;
        }
        lockedChanged = true;
      }
    });

    if (lockedChanged) {
      saveSettings();
    }

    updateStatusSummary();
  }

  function updateStatusSummary() {
    const totalSeats = rows * cols;
    
    // Count how many students are currently assigned (including locked)
    const assignedCount = assignedSeats.filter(s => s !== null).length;
    const remainingCount = Math.max(0, students.length - assignedCount);
    
    unassignedCountSpan.textContent = remainingCount;
    lockedCountSpan.textContent = lockedSeats.size;
  }

  function updateThemeUI() {
    document.body.className = theme === 'dark' ? 'dark-theme' : 'light-theme';
  }

  // ==========================================================================
  // Grid Rendering
  // ==========================================================================
  function renderGrid() {
    gridContainer.style.setProperty('--grid-rows', rows);
    gridContainer.style.setProperty('--grid-cols', cols);
    
    // Set direct grid style
    gridContainer.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    gridContainer.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    
    gridContainer.innerHTML = '';
    
    for (let i = 0; i < rows * cols; i++) {
      const row = Math.floor(i / cols) + 1;
      const col = (i % cols) + 1;
      
      const seatCard = document.createElement('div');
      seatCard.className = 'seat-card';
      seatCard.dataset.index = i;
      
      const isLocked = lockedSeats.has(i);
      const studentName = assignedSeats[i];
      
      if (isLocked) {
        seatCard.classList.add('is-locked', 'flipped');
      } else if (studentName) {
        seatCard.classList.add('flipped');
      }
      
      const frontHTML = `
        <div class="seat-card-front">
          <span class="seat-number">${row}-${col}</span>
          <i class="status-icon" data-lucide="${isLocked ? 'lock' : 'plus-circle'}"></i>
        </div>
      `;
      
      const backHTML = `
        <div class="seat-card-back ${isLocked ? 'locked' : (studentName ? 'assigned' : '')}">
          <span class="student-name">${studentName || ''}</span>
          ${isLocked ? '<span class="lock-indicator"><i data-lucide="lock"></i></span>' : ''}
        </div>
      `;
      
      seatCard.innerHTML = `
        <div class="seat-card-inner">
          ${frontHTML}
          ${backHTML}
        </div>
      `;
      
      seatCard.addEventListener('click', () => handleSeatClick(i));
      
      gridContainer.appendChild(seatCard);
    }
    
    lucide.createIcons();
    updateStatusSummary();
  }

  // ==========================================================================
  // Interactions & Modal Handlers
  // ==========================================================================
  function handleSeatClick(seatIndex) {
    if (lockMode) {
      openLockModal(seatIndex);
    } else {
      // Normal draw mode
      const selectedDrawMode = document.querySelector('input[name="draw-mode"]:checked').value;
      if (selectedDrawMode === 'mode-b') {
        // Mode B: Roulette per seat
        triggerRouletteForSeat(seatIndex);
      }
    }
  }

  // Lock Modal
  function openLockModal(seatIndex) {
    activeLockSeatIndex = seatIndex;
    modalStudentList.innerHTML = '';
    
    const row = Math.floor(seatIndex / cols) + 1;
    const col = (seatIndex % cols) + 1;
    lockModal.querySelector('h2').textContent = `${row}행 ${col}열 자리 고정 설정`;
    
    // Add "none/empty" option if seat is currently locked
    const currentlyLockedName = lockedSeats.get(seatIndex);
    
    // Find all students and highlight locked ones
    students.forEach(studentName => {
      const btn = document.createElement('button');
      btn.className = 'modal-student-btn';
      btn.textContent = studentName;
      
      // Check if student is already locked to another seat
      let isLockedElsewhere = false;
      lockedSeats.forEach((lockedName, lockedIdx) => {
        if (lockedName === studentName && lockedIdx !== seatIndex) {
          isLockedElsewhere = true;
        }
      });
      
      if (isLockedElsewhere) {
        btn.classList.add('is-locked');
        btn.disabled = true;
      } else {
        if (currentlyLockedName === studentName) {
          btn.style.backgroundColor = 'var(--accent)';
          btn.style.color = '#fff';
          btn.style.borderColor = 'var(--accent)';
        }
        btn.addEventListener('click', () => {
          lockStudentToSeat(seatIndex, studentName);
          closeModal(lockModal);
        });
      }
      
      modalStudentList.appendChild(btn);
    });
    
    if (currentlyLockedName) {
      btnReleaseLock.style.display = 'block';
    } else {
      btnReleaseLock.style.display = 'none';
    }
    
    showModal(lockModal);
  }

  function lockStudentToSeat(seatIndex, studentName) {
    // If student was locked to another seat somehow, remove it
    lockedSeats.forEach((v, k) => {
      if (v === studentName) {
        lockedSeats.delete(k);
        assignedSeats[k] = null;
      }
    });

    // Also remove the student from current assignment if they were assigned elsewhere
    const prevIndex = assignedSeats.indexOf(studentName);
    if (prevIndex !== -1) {
      assignedSeats[prevIndex] = null;
    }

    lockedSeats.set(seatIndex, studentName);
    assignedSeats[seatIndex] = studentName;
    
    saveSettings();
    renderGrid();
  }

  function releaseSeatLock(seatIndex) {
    if (lockedSeats.has(seatIndex)) {
      lockedSeats.delete(seatIndex);
      assignedSeats[seatIndex] = null;
      saveSettings();
      renderGrid();
    }
  }

  function showModal(modalEl) {
    modalEl.classList.add('show');
  }

  function closeModal(modalEl) {
    modalEl.classList.remove('show');
  }

  // ==========================================================================
  // Layout and Drawing Algorithms
  // ==========================================================================
  
  // Fisher-Yates Shuffle
  function shuffle(array) {
    let currentIndex = array.length, randomIndex;
    while (currentIndex !== 0) {
      randomIndex = Math.floor(Math.random() * currentIndex);
      currentIndex--;
      [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
    }
    return array;
  }

  // Mode A: Shuffle All
  function shuffleAll() {
    // Filter out students who are locked to seats (robust duplicate handling)
    let pool = [...students];
    lockedSeats.forEach(name => {
      const index = pool.indexOf(name);
      if (index !== -1) {
        pool.splice(index, 1);
      }
    });
    
    if (pool.length === 0 && students.length > 0 && lockedSeats.size === 0) {
      alert('학생 명단을 확인해 주세요.');
      return;
    }
    
    // Shuffle the pool
    const shuffledPool = shuffle([...pool]);
    
    // Reset assignedSeats to empty except locks
    assignedSeats = Array(rows * cols).fill(null);
    lockedSeats.forEach((name, idx) => {
      if (idx < rows * cols) {
        assignedSeats[idx] = name;
      }
    });

    let poolIndex = 0;
    for (let i = 0; i < rows * cols; i++) {
      if (!lockedSeats.has(i)) {
        if (poolIndex < shuffledPool.length) {
          assignedSeats[i] = shuffledPool[poolIndex];
          poolIndex++;
        }
      }
    }

    // Re-render immediately without flipped state, then trigger cascading flips
    renderGridNoFlip();
    
    // Animate flips cascading
    const seatCards = gridContainer.querySelectorAll('.seat-card');
    let delay = 0;
    
    seatCards.forEach((card) => {
      const idx = parseInt(card.dataset.index, 10);
      // Skip if locked (already flipped) or empty
      if (lockedSeats.has(idx)) return;
      if (!assignedSeats[idx]) return;
      
      setTimeout(() => {
        card.classList.add('flipped');
      }, delay);
      delay += 60; // 60ms increment for cascading flip effect
    });

    // Confetti after all cards have flipped
    setTimeout(() => {
      fireConfettiShower();
    }, delay + 500);
    
    updateStatusSummary();
  }

  function renderGridNoFlip() {
    gridContainer.innerHTML = '';
    for (let i = 0; i < rows * cols; i++) {
      const row = Math.floor(i / cols) + 1;
      const col = (i % cols) + 1;
      
      const seatCard = document.createElement('div');
      seatCard.className = 'seat-card';
      seatCard.dataset.index = i;
      
      const isLocked = lockedSeats.has(i);
      const studentName = assignedSeats[i];
      
      // If locked, it is always flipped. Otherwise start unflipped.
      if (isLocked) {
        seatCard.classList.add('is-locked', 'flipped');
      }
      
      const frontHTML = `
        <div class="seat-card-front">
          <span class="seat-number">${row}-${col}</span>
          <i class="status-icon" data-lucide="${isLocked ? 'lock' : 'plus-circle'}"></i>
        </div>
      `;
      
      const backHTML = `
        <div class="seat-card-back ${isLocked ? 'locked' : (studentName ? 'assigned' : '')}">
          <span class="student-name">${studentName || ''}</span>
          ${isLocked ? '<span class="lock-indicator"><i data-lucide="lock"></i></span>' : ''}
        </div>
      `;
      
      seatCard.innerHTML = `
        <div class="seat-card-inner">
          ${frontHTML}
          ${backHTML}
        </div>
      `;
      
      seatCard.addEventListener('click', () => handleSeatClick(i));
      gridContainer.appendChild(seatCard);
    }
    lucide.createIcons();
  }

  // Mode B: Roulette per seat
  function triggerRouletteForSeat(seatIndex) {
    // Prevent if seat is locked
    if (lockedSeats.has(seatIndex)) {
      alert('고정된 자리입니다.');
      return;
    }
    
    // Prevent if seat is already assigned (ask for clear or overwrite)
    if (assignedSeats[seatIndex] !== null) {
      if (!confirm('이미 학생이 배치된 자리입니다. 다시 뽑으시겠습니까?')) {
        return;
      }
      // Release current assignment
      assignedSeats[seatIndex] = null;
      renderGrid();
    }
    
    // Find students not yet assigned (Robust handling of duplicates)
    let pool = [...students];
    assignedSeats.forEach(name => {
      if (name !== null) {
        const index = pool.indexOf(name);
        if (index !== -1) {
          pool.splice(index, 1);
        }
      }
    });
    
    if (pool.length === 0) {
      alert('더 이상 배치할 학생이 없습니다.');
      return;
    }
    
    const row = Math.floor(seatIndex / cols) + 1;
    const col = (seatIndex % cols) + 1;
    
    rouletteTargetSeatLabel.textContent = `${row}행 ${col}열 자리 추첨`;
    rouletteMessage.textContent = '대기 중...';
    
    // Pick the winner
    const winner = pool[Math.floor(Math.random() * pool.length)];
    
    // Build roulette list (30 items total, stopping at index 25)
    const rouletteSize = 30;
    const targetStopIndex = 25;
    const itemsHTML = [];
    
    for (let i = 0; i < rouletteSize; i++) {
      let name;
      if (i === targetStopIndex) {
        name = winner;
      } else {
        // Pick a random student from the pool for visual variation
        name = pool[Math.floor(Math.random() * pool.length)];
      }
      
      const isWinnerItem = (i === targetStopIndex);
      itemsHTML.push(`
        <div class="roulette-item ${isWinnerItem ? 'target-winner' : ''}" style="height: 80px; line-height: 80px;">
          ${name}
        </div>
      `);
    }
    
    rouletteStrip.innerHTML = itemsHTML.join('');
    
    // Reset position
    rouletteStrip.style.transition = 'none';
    rouletteStrip.style.transform = 'translateY(0)';
    
    // Show Modal (triggers CSS fade-in)
    showModal(rouletteModal);
    
    // Force Reflow
    rouletteStrip.offsetHeight;
    
    // Start spin after modal has finished fading in (300ms delay) to prevent transition lag
    setTimeout(() => {
      rouletteMessage.textContent = '돌아가는 중...';
      rouletteStrip.style.transition = 'transform 3.0s cubic-bezier(0.1, 0.8, 0.15, 1)';
      // Translate to center the winner item (each item is exactly 80px high)
      rouletteStrip.style.transform = `translateY(-${targetStopIndex * 80}px)`;
    }, 300);
    
    // End Spin (triggered at start delay + spin duration + tiny buffer = 300ms + 3000ms + 100ms = 3400ms)
    setTimeout(() => {
      // Visual feedback on the winning element
      const winnerElement = rouletteStrip.querySelector('.target-winner');
      if (winnerElement) {
        winnerElement.classList.add('winner');
      }
      
      rouletteMessage.innerHTML = `<span style="color: #10b981; font-weight: 700;">★ ${winner} ★</span> 학생 당첨!`;
      
      // Spark confetti
      fireConfettiBurst();
      
      // Update seat info & save
      assignedSeats[seatIndex] = winner;
      
      // Auto close and re-render after 1.5 seconds
      setTimeout(() => {
        closeModal(rouletteModal);
        renderGrid();
      }, 1500);
      
    }, 3400);
  }

  // Reset Seats
  function resetSeats() {
    if (confirm('모든 임의 배치 결과를 초기화하시겠습니까? (고정된 자리는 유지됩니다)')) {
      assignedSeats = Array(rows * cols).fill(null);
      // Re-populate locked seats
      lockedSeats.forEach((name, idx) => {
        if (idx < rows * cols) {
          assignedSeats[idx] = name;
        }
      });
      renderGrid();
    }
  }

  // ==========================================================================
  // Visual Effects (Confetti)
  // ==========================================================================
  function fireConfettiBurst() {
    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.6 }
    });
  }

  function fireConfettiShower() {
    const duration = 2 * 1000;
    const end = Date.now() + duration;

    (function frame() {
      confetti({
        particleCount: 3,
        angle: 60,
        spread: 55,
        origin: { x: 0 }
      });
      confetti({
        particleCount: 3,
        angle: 120,
        spread: 55,
        origin: { x: 1 }
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    }());
  }

  // ==========================================================================
  // Image Capture & Download
  // ==========================================================================
  function captureClassroomImage() {
    // Add temporary class for styling capture if needed (e.g. hides scrollbars)
    document.body.classList.add('is-capturing');
    
    // Configure html2canvas options
    const options = {
      backgroundColor: theme === 'dark' ? '#0b0f19' : '#f4f6fa',
      scale: 2, // High resolution
      logging: false,
      useCORS: true
    };
    
    html2canvas(captureArea, options).then(canvas => {
      document.body.classList.remove('is-capturing');
      
      // Create download link
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      link.download = `교실_자리배치도_${dateStr}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    }).catch(err => {
      document.body.classList.remove('is-capturing');
      console.error('Error during capture:', err);
      alert('이미지 저장 중 오류가 발생했습니다.');
    });
  }

  // ==========================================================================
  // Event Listeners Setup
  // ==========================================================================
  function setupEventListeners() {
    // Inputs Change
    studentInput.addEventListener('input', () => {
      updateStudentList();
      saveSettings();
    });

    gridRowsInput.addEventListener('change', (e) => {
      let val = parseInt(e.target.value, 10);
      if (isNaN(val) || val < 1) val = 1;
      if (val > 12) val = 12;
      e.target.value = val;
      rows = val;
      
      // Adjust assignedSeats size
      assignedSeats = Array(rows * cols).fill(null);
      lockedSeats.forEach((name, idx) => {
        if (idx < rows * cols) {
          assignedSeats[idx] = name;
        } else {
          // Seat index out of new bounds, remove lock
          lockedSeats.delete(idx);
        }
      });

      saveSettings();
      updateStudentList();
      renderGrid();
    });

    gridColsInput.addEventListener('change', (e) => {
      let val = parseInt(e.target.value, 10);
      if (isNaN(val) || val < 1) val = 1;
      if (val > 12) val = 12;
      e.target.value = val;
      cols = val;
      
      // Adjust assignedSeats size
      assignedSeats = Array(rows * cols).fill(null);
      lockedSeats.forEach((name, idx) => {
        if (idx < rows * cols) {
          assignedSeats[idx] = name;
        } else {
          // Seat index out of new bounds, remove lock
          lockedSeats.delete(idx);
        }
      });

      saveSettings();
      updateStudentList();
      renderGrid();
    });

    // Lock Mode Toggle
    lockModeToggle.addEventListener('change', (e) => {
      lockMode = e.target.checked;
      
      // Visual helper class on grid container
      if (lockMode) {
        gridContainer.classList.add('lock-mode-active');
      } else {
        gridContainer.classList.remove('lock-mode-active');
      }
    });

    // Buttons
    btnShuffle.addEventListener('click', () => {
      // Ensure we are not in lock mode when shuffling
      if (lockMode) {
        alert('자리 배치 전 "자리 고정 모드"를 비활성화 해주세요.');
        return;
      }
      shuffleAll();
    });

    btnReset.addEventListener('click', resetSeats);
    
    btnCapture.addEventListener('click', captureClassroomImage);
    
    btnThemeToggle.addEventListener('click', () => {
      theme = theme === 'dark' ? 'light' : 'dark';
      updateThemeUI();
      saveSettings();
    });

    // Modal Close
    btnCloseModal.addEventListener('click', () => closeModal(lockModal));
    btnReleaseLock.addEventListener('click', () => {
      if (activeLockSeatIndex !== null) {
        releaseSeatLock(activeLockSeatIndex);
        closeModal(lockModal);
      }
    });

    // Close modal if clicked outside
    window.addEventListener('click', (e) => {
      if (e.target === lockModal) {
        closeModal(lockModal);
      }
    });
  }

  // Start App
  init();
});
