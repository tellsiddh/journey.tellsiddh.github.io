/* ---------------- Storage ---------------- */
function loadData() {
    return JSON.parse(localStorage.getItem("journalData") || "{}");
}

function saveData() {
    localStorage.setItem("journalData", JSON.stringify(data));
}

let data = loadData();
let activeTemplate = null;
let isTemplateMode = false; // false = content mode, true = template mode
let draggedElement = null;
let draggedFromContainer = null;

// DOM Elements
const templateList = document.getElementById("templateList");
const newTemplateBtn = document.getElementById("newTemplateBtn");
const entryDate = document.getElementById("entryDate");
const activeTemplateName = document.getElementById("activeTemplateName");
const blockToolbar = document.getElementById("blockToolbar");
const page = document.getElementById("page");
const contentModeBtn = document.getElementById("contentModeBtn");
const templateModeBtn = document.getElementById("templateModeBtn");
const deleteTemplateBtn = document.getElementById("deleteTemplateBtn");
const renameModal = document.getElementById("renameModal");
const renameInput = document.getElementById("renameInput");
const renameConfirm = document.getElementById("renameConfirm");
const renameCancel = document.getElementById("renameCancel");
const slashMenu = document.getElementById("slashMenu");
const saveIndicator = document.getElementById("saveIndicator");
const sidebarToggle = document.getElementById("sidebarToggle");
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const sidebar = document.getElementById("sidebar");
const sidebarBackdrop = document.getElementById("sidebarBackdrop");
const dateScroller = document.getElementById("dateScroller");
const dateList = document.getElementById("dateList");
const datePrevBtn = document.getElementById("datePrevBtn");
const dateNextBtn = document.getElementById("dateNextBtn");

let currentSlashBlock = null;
let slashMenuVisible = false;
let selectedMenuIndex = 0;
let saveTimeout = null;
let isSaving = false;
let currentDate = new Date();

// Set initial date
const today = new Date();
currentDate = new Date(today.getFullYear(), today.getMonth(), today.getDate());

// Mobile sidebar toggle
function toggleSidebar() {
    // Only toggle on mobile
    if (window.innerWidth <= 768) {
        sidebar.classList.toggle('sidebar-collapsed');
        sidebarBackdrop.classList.toggle('active');
        document.body.classList.toggle('sidebar-open');
        feather.replace();
    }
}

function closeSidebarOnMobile() {
    if (window.innerWidth <= 768) {
        sidebar.classList.add('sidebar-collapsed');
        sidebarBackdrop.classList.remove('active');
        document.body.classList.remove('sidebar-open');
    }
}

function openSidebarOnMobile() {
    if (window.innerWidth <= 768) {
        sidebar.classList.remove('sidebar-collapsed');
        sidebarBackdrop.classList.add('active');
        document.body.classList.add('sidebar-open');
    }
}

// Ensure sidebar is visible on desktop
window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
        sidebar.classList.remove('sidebar-collapsed');
        sidebarBackdrop.classList.remove('active');
        document.body.classList.remove('sidebar-open');
    }
});

// Initialize sidebar state on load
if (window.innerWidth > 768) {
    sidebar.classList.remove('sidebar-collapsed');
} else {
    sidebar.classList.add('sidebar-collapsed');
}

/* ---------------- Date Scroller ---------------- */
function renderDateScroller() {
    if (!activeTemplate || isTemplateMode) {
        dateScroller.style.display = 'none';
        return;
    }
    
    dateScroller.style.display = 'flex';
    dateList.innerHTML = '';
    
    // Generate dates: 30 days before and after current date
    const dates = [];
    for (let i = -30; i <= 30; i++) {
        const date = new Date(currentDate);
        date.setDate(currentDate.getDate() + i);
        dates.push(date);
    }
    
    dates.forEach(date => {
        const dateItem = document.createElement('div');
        dateItem.className = 'date-item';
        
        const dateStr = date.toISOString().split('T')[0];
        const isSelected = dateStr === formatDateForInput(currentDate);
        const isToday = dateStr === formatDateForInput(new Date());
        
        if (isSelected) dateItem.classList.add('selected');
        if (isToday) dateItem.classList.add('today');
        
        const dayNum = document.createElement('div');
        dayNum.className = 'date-day';
        dayNum.textContent = date.getDate();
        
        const dayName = document.createElement('div');
        dayName.className = 'date-name';
        dayName.textContent = date.toLocaleDateString('en-US', { weekday: 'short' });
        
        const monthName = document.createElement('div');
        monthName.className = 'date-month';
        monthName.textContent = date.toLocaleDateString('en-US', { month: 'short' });
        
        dateItem.appendChild(dayNum);
        dateItem.appendChild(dayName);
        dateItem.appendChild(monthName);
        
        dateItem.onclick = () => {
            currentDate = date;
            loadEntry();
            renderDateScroller();
        };
        
        dateList.appendChild(dateItem);
    });
    
    // Scroll to selected date
    setTimeout(() => {
        const selectedItem = dateList.querySelector('.date-item.selected');
        if (selectedItem) {
            selectedItem.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        }
    }, 100);
    
    feather.replace();
}

function formatDateForInput(date) {
    return date.toISOString().split('T')[0];
}

datePrevBtn.onclick = () => {
    currentDate.setDate(currentDate.getDate() - 1);
    loadEntry();
    renderDateScroller();
};

dateNextBtn.onclick = () => {
    currentDate.setDate(currentDate.getDate() + 1);
    loadEntry();
    renderDateScroller();
};

if (sidebarToggle) {
    sidebarToggle.onclick = toggleSidebar;
}

if (mobileMenuBtn) {
    mobileMenuBtn.onclick = toggleSidebar;
}

if (sidebarBackdrop) {
    sidebarBackdrop.onclick = closeSidebarOnMobile;
}

// Close sidebar when template is selected on mobile
function loadTemplate(id) {
    // Save current template state before switching
    if (activeTemplate && activeTemplate !== id) {
        const blocks = extractBlocksFromPage();
        
        if (isTemplateMode) {
            data[activeTemplate].structure = blocks;
        } else {
            const date = formatDateForInput(currentDate);
            data[activeTemplate].entries[date] = blocks;
        }
        
        saveData();
    }
    
    activeTemplate = id;
    activeTemplateName.textContent = data[id].name;
    
    if (isTemplateMode) {
        loadTemplateStructure();
    } else {
        loadEntry();
    }
    
    loadTemplateList();
    renderDateScroller();
    showSaveIndicator('saved');
    
    // Close sidebar on mobile after selection
    closeSidebarOnMobile();
}

// Initialize Feather Icons
document.addEventListener('DOMContentLoaded', () => {
    feather.replace();
});

/* ---------------- Mode Switching ---------------- */
contentModeBtn.onclick = () => switchMode('content');
templateModeBtn.onclick = () => switchMode('template');

function switchMode(mode) {
    // Save current state before switching
    if (activeTemplate) {
        const blocks = extractBlocksFromPage();
        
        if (isTemplateMode) {
            data[activeTemplate].structure = blocks;
        } else {
            const date = formatDateForInput(currentDate);
            data[activeTemplate].entries[date] = blocks;
        }
        
        saveData();
    }
    
    if (mode === 'content') {
        isTemplateMode = false;
        contentModeBtn.classList.add('active');
        templateModeBtn.classList.remove('active');
        loadEntry();
        renderDateScroller();
    } else {
        isTemplateMode = true;
        templateModeBtn.classList.add('active');
        contentModeBtn.classList.remove('active');
        loadTemplateStructure();
        renderDateScroller();
    }
    
    showSaveIndicator('saved');
}

/* ---------------- Template Creation ---------------- */
newTemplateBtn.onclick = () => {
    const name = prompt("Template name:");
    if (!name || name.trim() === "") return;

    const id = Date.now().toString();
    data[id] = {
        name: name.trim(),
        structure: [],      // No dummy blocks
        entries: {}
    };

    saveData();
    loadTemplateList();
    loadTemplate(id);
};

/* ---------------- Template List ---------------- */
function loadTemplateList() {
    templateList.innerHTML = "";

    Object.keys(data).forEach(id => {
        const li = document.createElement("li");
        li.className = "template-item";
        
        const nameSpan = document.createElement("span");
        nameSpan.textContent = data[id].name;
        nameSpan.className = "template-name";
        
        const actionsDiv = document.createElement("div");
        actionsDiv.className = "template-actions";
        
        const renameBtn = document.createElement("button");
        renameBtn.innerHTML = '<i data-feather="edit-2"></i>';
        renameBtn.className = "icon-btn-small";
        renameBtn.title = "Rename";
        renameBtn.onclick = (e) => {
            e.stopPropagation();
            openRenameModal(id);
        };
        
        const deleteBtn = document.createElement("button");
        deleteBtn.innerHTML = '<i data-feather="trash-2"></i>';
        deleteBtn.className = "icon-btn-small delete-btn";
        deleteBtn.title = "Delete";
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            deleteTemplateById(id);
        };
        
        actionsDiv.appendChild(renameBtn);
        actionsDiv.appendChild(deleteBtn);
        
        li.appendChild(nameSpan);
        li.appendChild(actionsDiv);

        if (id === activeTemplate) li.classList.add("active");

        li.onclick = () => loadTemplate(id);

        templateList.appendChild(li);
    });
    
    feather.replace();
}

// Rename Modal
function openRenameModal(templateId) {
    renameInput.value = data[templateId].name;
    renameModal.style.display = "flex";
    renameInput.focus();
    
    renameConfirm.onclick = () => {
        const newName = renameInput.value.trim();
        if (newName) {
            data[templateId].name = newName;
            saveData();
            loadTemplateList();
            if (activeTemplate === templateId) {
                activeTemplateName.textContent = newName;
            }
        }
        renameModal.style.display = "none";
    };
}

renameCancel.onclick = () => {
    renameModal.style.display = "none";
};

renameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        renameConfirm.click();
    }
});

loadTemplateList();

/* ---------------- Template Switching & Deletion ---------------- */
// Note: loadTemplate is now defined earlier with mobile sidebar support

function deleteTemplateById(id) {
    const templateName = data[id].name;
    const entryCount = Object.keys(data[id].entries || {}).length;
    
    const message = entryCount > 0 
        ? `Delete "${templateName}"?\n\nThis will delete ${entryCount} journal ${entryCount === 1 ? 'entry' : 'entries'}. This action cannot be undone.`
        : `Delete "${templateName}"?`;
    
    if (confirm(message)) {
        delete data[id];
        saveData();
        
        // If deleting the active template, select another or clear
        if (id === activeTemplate) {
            const remainingTemplates = Object.keys(data);
            if (remainingTemplates.length > 0) {
                loadTemplate(remainingTemplates[0]);
            } else {
                activeTemplate = null;
                activeTemplateName.textContent = "Select a journey";
                page.innerHTML = '<div id="pageTitle" class="page-title"><h1 id="pageTitleText" contenteditable="false">Select a journey</h1></div>';
            }
        }
        
        loadTemplateList();
        showSaveIndicator('saved');
    }
}

deleteTemplateBtn.onclick = () => {
    if (!activeTemplate) {
        alert('Please select a template first');
        return;
    }
    deleteTemplateById(activeTemplate);
};

/* ---------------- Template Structure Editing ---------------- */
function loadTemplateStructure() {
    if (!activeTemplate) return;
    
    const template = data[activeTemplate];
    renderBlocks(template.structure, true);
}

/* ---------------- Entries ---------------- */
function loadEntry() {
    if (!activeTemplate) return;

    const template = data[activeTemplate];
    const date = formatDateForInput(currentDate);

    let entry = template.entries[date];

    if (entry) {
        // Check if template structure has changed
        if (!structuresMatch(entry, template.structure)) {
            // Template changed - migrate data
            entry = migrateEntryToNewStructure(entry, template.structure);
            template.entries[date] = entry;
            saveData();
        }
        renderBlocks(entry, false);
    } else {
        // Create new entry from template
        const clone = JSON.parse(JSON.stringify(template.structure));
        template.entries[date] = clone;
        renderBlocks(clone, false);
        saveData();
    }
    
    showSaveIndicator('saved');
}

function structuresMatch(entry, structure) {
    return JSON.stringify(getStructureSchema(entry)) === JSON.stringify(getStructureSchema(structure));
}

function getStructureSchema(blocks) {
    return blocks.map(b => {
        if (b.type === 'flex-row') {
            return { type: b.type, children: getStructureSchema(b.children || []) };
        }
        return { type: b.type };
    });
}

function migrateEntryToNewStructure(oldEntry, newStructure) {
    // Try to preserve content where types match
    const migrated = JSON.parse(JSON.stringify(newStructure));
    
    function migrate(newBlocks, oldBlocks) {
        newBlocks.forEach((newBlock, i) => {
            if (oldBlocks[i] && oldBlocks[i].type === newBlock.type) {
                // Types match - preserve content
                if (newBlock.type === 'flex-row') {
                    migrate(newBlock.children, oldBlocks[i].children || []);
                } else {
                    newBlock.content = oldBlocks[i].content;
                    if (newBlock.type === 'todo') {
                        newBlock.done = oldBlocks[i].done;
                    }
                }
            }
        });
    }
    
    migrate(migrated, oldEntry);
    return migrated;
}

/* ---------------- Rendering ---------------- */
function renderBlocks(blocks, isTemplate) {
    // Keep the title
    const pageTitle = document.getElementById('pageTitle');
    const pageTitleText = document.getElementById('pageTitleText');
    
    page.innerHTML = "";
    page.className = "page-content";
    
    // Re-add title
    if (pageTitle && pageTitleText) {
        page.appendChild(pageTitle);
        
        // Update title - always show template/entry name
        if (activeTemplate) {
            const templateName = data[activeTemplate].name;
            pageTitleText.textContent = templateName;
            
            // Only allow editing in template mode
            if (isTemplate) {
                pageTitleText.contentEditable = 'true';
            } else {
                pageTitleText.contentEditable = 'false';
            }
        } else {
            pageTitleText.textContent = "Select a journey";
            pageTitleText.contentEditable = 'false';
        }
        
        // Save title changes (only in template mode)
        pageTitleText.oninput = () => {
            if (activeTemplate && isTemplateMode) {
                data[activeTemplate].name = pageTitleText.textContent.trim();
                activeTemplateName.textContent = pageTitleText.textContent.trim();
                saveData();
                loadTemplateList();
                showSaveIndicator('saved');
            }
        };
    }
    
    if (!blocks || blocks.length === 0) {
        // Always add an initial text block for typing
        const initialBlock = createBlock('text');
        const el = renderBlock(initialBlock, isTemplate);
        page.appendChild(el);
        feather.replace();
        
        // Focus on it
        setTimeout(() => {
            const p = el.querySelector('p[contenteditable]');
            if (p) p.focus();
        }, 100);
        
        saveCurrentState();
        return;
    }

    blocks.forEach(block => {
        const el = renderBlock(block, isTemplate);
        page.appendChild(el);
    });
    
    feather.replace();
}

function renderBlock(b, isTemplate) {
    let div = document.createElement("div");
    div.className = "block";
    div.dataset.type = b.type;
    div.draggable = true;
    
    // Drag handle
    const dragHandle = document.createElement("div");
    dragHandle.className = "drag-handle";
    dragHandle.innerHTML = '<i data-feather="menu"></i>';
    div.appendChild(dragHandle);
    
    // Delete button
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "block-delete";
    deleteBtn.innerHTML = '<i data-feather="x"></i>';
    deleteBtn.onclick = () => deleteBlock(div);
    div.appendChild(deleteBtn);
    
    // Content container
    const content = document.createElement("div");
    content.className = "block-content";

    if (b.type === "heading") {
        const h2 = document.createElement("h2");
        h2.contentEditable = true;
        h2.innerHTML = b.content || '';
        content.appendChild(h2);
        setupSlashCommand(h2, div);
    }
    else if (b.type === "text") {
        const p = document.createElement("p");
        p.contentEditable = true;
        p.innerHTML = b.content || '';
        content.appendChild(p);
        setupSlashCommand(p, div);
    }
    else if (b.type === "bullet") {
        const ul = document.createElement("ul");
        ul.contentEditable = true;
        ul.innerHTML = b.content || "<li></li>";
        content.appendChild(ul);
        setupSlashCommand(ul, div);
    }
    else if (b.type === "todo") {
        const todoDiv = document.createElement("div");
        todoDiv.className = "todo-item";
        
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = b.done || false;
        checkbox.onchange = () => saveCurrentState();
        
        const span = document.createElement("span");
        span.contentEditable = true;
        span.textContent = b.content || '';
        
        // Special handling for todo - Enter creates new todo
        span.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !slashMenuVisible && !e.shiftKey) {
                e.preventDefault();
                createNewTodoAfter(div);
            } else if (e.key === 'Backspace') {
                const text = span.textContent.trim();
                if (text === '' && page.children.length > 1) {
                    e.preventDefault();
                    deleteBlock(div);
                }
            }
        });
        
        span.oninput = () => saveCurrentState();
        
        todoDiv.appendChild(checkbox);
        todoDiv.appendChild(span);
        content.appendChild(todoDiv);
    }
    else if (b.type === "table") {
        const tableWrapper = document.createElement("div");
        tableWrapper.className = "table-wrapper";
        
        const table = document.createElement("table");
        (b.content || [["", ""], ["", ""]]).forEach(row => {
            const tr = document.createElement("tr");
            row.forEach(cell => {
                const td = document.createElement("td");
                td.contentEditable = true;
                td.textContent = cell;
                td.oninput = saveCurrentState;
                tr.appendChild(td);
            });
            table.appendChild(tr);
        });
        
        const tableControls = document.createElement("div");
        tableControls.className = "table-controls";
        
        const addRowBtn = document.createElement("button");
        addRowBtn.innerHTML = '<i data-feather="plus"></i> Row';
        addRowBtn.className = "table-btn";
        addRowBtn.onclick = () => {
            const tr = document.createElement("tr");
            const colCount = table.rows[0]?.cells.length || 2;
            for (let i = 0; i < colCount; i++) {
                const td = document.createElement("td");
                td.contentEditable = true;
                td.oninput = saveCurrentState;
                tr.appendChild(td);
            }
            table.appendChild(tr);
            saveCurrentState();
            feather.replace();
        };
        
        const addColBtn = document.createElement("button");
        addColBtn.innerHTML = '<i data-feather="plus"></i> Column';
        addColBtn.className = "table-btn";
        addColBtn.onclick = () => {
            Array.from(table.rows).forEach(row => {
                const td = document.createElement("td");
                td.contentEditable = true;
                td.oninput = saveCurrentState;
                row.appendChild(td);
            });
            saveCurrentState();
            feather.replace();
        };
        
        tableControls.appendChild(addRowBtn);
        tableControls.appendChild(addColBtn);
        
        tableWrapper.appendChild(table);
        tableWrapper.appendChild(tableControls);
        content.appendChild(tableWrapper);
    }
    else if (b.type === "flex-row") {
        div.classList.add("flex-row");
        content.className = "flex-row-content";
        
        (b.children || []).forEach(child => {
            const c = renderBlock(child, isTemplate);
            content.appendChild(c);
        });
        
        // Drop zone for adding to flex row
        const dropzone = document.createElement("div");
        dropzone.className = "flex-dropzone";
        dropzone.innerHTML = '<i data-feather="plus-circle"></i>';
        content.appendChild(dropzone);
        
        setupFlexRowDropzone(content, dropzone);
        
        // Setup mutation observer to detect changes in flex row
        const observer = new MutationObserver(() => {
            saveCurrentState();
        });
        observer.observe(content, { childList: true, subtree: true });
    }
    
    div.appendChild(content);
    
    // Setup drag and drop
    setupDragAndDrop(div);
    
    // Auto-save on input
    content.oninput = saveCurrentState;
    
    return div;
}

/* ---------------- Drag and Drop ---------------- */
function setupDragAndDrop(element) {
    element.addEventListener('dragstart', (e) => {
        draggedElement = element;
        draggedFromContainer = element.parentElement;
        element.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.stopPropagation(); // Prevent parent handlers
    });
    
    element.addEventListener('dragend', (e) => {
        element.classList.remove('dragging');
        draggedElement = null;
        draggedFromContainer = null;
        e.stopPropagation();
    });
    
    element.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation(); // Prevent bubbling to parent blocks
        
        const dragging = document.querySelector('.dragging');
        if (!dragging || dragging === element) return;
        
        const container = element.parentElement;
        if (!container) return;
        
        // Don't allow dragging into nested blocks
        if (element.contains(dragging)) return;
        
        const afterElement = getDragAfterElement(container, e.clientY);
        
        try {
            if (afterElement == null) {
                // Only append if not already the last child and in the same container
                if (container.lastElementChild !== dragging && !container.contains(dragging)) {
                    container.appendChild(dragging);
                }
            } else {
                // Verify both elements are in the same container
                if (container.contains(afterElement) && 
                    afterElement !== dragging && 
                    afterElement.parentElement === container) {
                    container.insertBefore(dragging, afterElement);
                }
            }
        } catch (err) {
            // Silently catch DOM errors
            console.warn('Drag operation skipped:', err.message);
        }
    });
    
    element.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Delay save to ensure DOM is updated
        setTimeout(() => saveCurrentState(), 100);
    });
}

function setupFlexRowDropzone(flexContent, dropzone) {
    // Click to add new block to flex row
    dropzone.addEventListener('click', (e) => {
        e.stopPropagation();
        showFlexRowMenu(flexContent, dropzone);
    });
    
    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.add('drag-over');
    });
    
    dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('drag-over');
    });
    
    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        dropzone.classList.remove('drag-over');
        
        if (draggedElement) {
            try {
                // Check if dropzone is still a child of flexContent
                if (flexContent.contains(dropzone)) {
                    flexContent.insertBefore(draggedElement, dropzone);
                } else {
                    flexContent.appendChild(draggedElement);
                }
                // Delay save to ensure DOM is updated
                setTimeout(() => saveCurrentState(), 100);
            } catch (err) {
                console.error('Drop error:', err);
            }
        }
    });
}

function showFlexRowMenu(flexContent, dropzone) {
    // Remove any existing menu
    const existingMenu = document.querySelector('.flex-row-menu');
    if (existingMenu) existingMenu.remove();
    
    const menu = document.createElement('div');
    menu.className = 'flex-row-menu';
    menu.innerHTML = `
        <button data-type="heading"><i data-feather="type"></i> Heading</button>
        <button data-type="text"><i data-feather="align-left"></i> Text</button>
        <button data-type="bullet"><i data-feather="list"></i> Bullet List</button>
        <button data-type="todo"><i data-feather="check-square"></i> To-Do</button>
        <button data-type="table"><i data-feather="grid"></i> Table</button>
    `;
    
    menu.style.position = 'absolute';
    menu.style.zIndex = '1000';
    
    // Position menu near dropzone
    const rect = dropzone.getBoundingClientRect();
    menu.style.top = rect.bottom + 'px';
    menu.style.left = rect.left + 'px';
    
    document.body.appendChild(menu);
    feather.replace();
    
    // Handle clicks
    menu.onclick = (e) => {
        const button = e.target.closest('button');
        if (!button) return;
        
        const type = button.dataset.type;
        const newBlock = createBlock(type);
        const newElement = renderBlock(newBlock, isTemplateMode);
        flexContent.insertBefore(newElement, dropzone);
        
        feather.replace();
        menu.remove();
        
        // Delay save to ensure DOM is updated
        setTimeout(() => {
            saveCurrentState();
            focusBlock(newElement);
        }, 100);
    };
    
    // Close menu when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closeMenu(e) {
            if (!menu.contains(e.target)) {
                menu.remove();
                document.removeEventListener('click', closeMenu);
            }
        });
    }, 0);
}

function getDragAfterElement(container, y) {
    // Get direct child blocks only
    const draggableElements = [...container.children].filter(child => 
        child.classList.contains('block') && !child.classList.contains('dragging')
    );
    
    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        
        if (offset < 0 && offset > closest.offset) {
            return { offset: offset, element: child };
        } else {
            return closest;
        }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
}

/* ---------------- Block Management ---------------- */
function deleteBlock(blockElement) {
    const nextBlock = blockElement.nextElementSibling;
    const prevBlock = blockElement.previousElementSibling;
    
    blockElement.remove();
    
    // Ensure there's always at least one block
    if (page.children.length === 0) {
        const newBlock = createBlock('text');
        const newElement = renderBlock(newBlock, isTemplateMode);
        page.appendChild(newElement);
        feather.replace();
    } else if (nextBlock) {
        focusBlock(nextBlock);
    } else if (prevBlock) {
        focusBlock(prevBlock);
    }
    
    saveCurrentState();
}

function focusBlock(blockElement) {
    if (!blockElement) return;
    
    const editable = blockElement.querySelector('[contenteditable="true"]');
    if (editable) {
        editable.focus();
        
        // Move cursor to end
        try {
            const range = document.createRange();
            const sel = window.getSelection();
            
            // Check if element has content
            if (editable.childNodes.length > 0) {
                range.selectNodeContents(editable);
                range.collapse(false);
            } else {
                range.setStart(editable, 0);
                range.setEnd(editable, 0);
            }
            
            sel.removeAllRanges();
            sel.addRange(range);
        } catch (e) {
            console.error('Focus error:', e);
        }
    }
}

function createBlock(type) {
    if (type === "heading") return { type, content: "" };
    if (type === "text") return { type, content: "" };
    if (type === "bullet") return { type, content: "<li></li>" };
    if (type === "todo") return { type, content: "", done: false };
    if (type === "table") return { type, content: [["",""],["",""]] };
    if (type === "flex-row") return { type, children: [] };
}

/* ---------------- Slash Command Menu ---------------- */
function setupSlashCommand(editableElement, blockElement) {
    editableElement.addEventListener('keydown', (e) => {
        // Handle slash command
        if (e.key === '/' && !slashMenuVisible) {
            const text = editableElement.textContent || editableElement.innerText;
            const cursorPos = getCursorPosition(editableElement);
            
            // Check if / is at the start or after a space
            if (cursorPos === 0 || text[cursorPos - 1] === ' ' || text.trim() === '') {
                e.preventDefault();
                currentSlashBlock = blockElement;
                showSlashMenu(editableElement);
            }
        }
        
        // Handle menu navigation
        if (slashMenuVisible) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                navigateSlashMenu(1);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                navigateSlashMenu(-1);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                selectSlashMenuItem();
            } else if (e.key === 'Escape') {
                hideSlashMenu();
            }
        }
        
        // Handle Enter to create new block
        if (e.key === 'Enter' && !slashMenuVisible && !e.shiftKey) {
            const type = blockElement.dataset.type;
            // Only handle for text and heading types (todo is handled separately)
            if (type === 'text' || type === 'heading') {
                e.preventDefault();
                createNewBlockAfter(blockElement);
            }
        }
        
        // Handle Backspace on empty block
        if (e.key === 'Backspace') {
            const text = (editableElement.textContent || editableElement.innerText).trim();
            if (text === '' && page.children.length > 1) {
                e.preventDefault();
                deleteBlock(blockElement);
            }
        }
    });
    
    editableElement.addEventListener('input', () => {
        if (slashMenuVisible) {
            const text = editableElement.textContent || editableElement.innerText;
            if (!text.includes('/')) {
                hideSlashMenu();
            }
        }
    });
}

function getCursorPosition(element) {
    const selection = window.getSelection();
    if (selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const preCaretRange = range.cloneRange();
        preCaretRange.selectNodeContents(element);
        preCaretRange.setEnd(range.endContainer, range.endOffset);
        return preCaretRange.toString().length;
    }
    return 0;
}

function showSlashMenu(editableElement) {
    slashMenuVisible = true;
    selectedMenuIndex = 0;
    
    // Position menu near cursor
    const rect = editableElement.getBoundingClientRect();
    slashMenu.style.display = 'block';
    slashMenu.style.top = (rect.bottom + window.scrollY + 5) + 'px';
    slashMenu.style.left = (rect.left + window.scrollX) + 'px';
    
    updateSlashMenuSelection();
    feather.replace();
}

function hideSlashMenu() {
    slashMenuVisible = false;
    slashMenu.style.display = 'none';
    currentSlashBlock = null;
    selectedMenuIndex = 0;
}

function navigateSlashMenu(direction) {
    const items = slashMenu.querySelectorAll('.slash-menu-item');
    selectedMenuIndex = (selectedMenuIndex + direction + items.length) % items.length;
    updateSlashMenuSelection();
}

function updateSlashMenuSelection() {
    const items = slashMenu.querySelectorAll('.slash-menu-item');
    items.forEach((item, index) => {
        if (index === selectedMenuIndex) {
            item.classList.add('selected');
        } else {
            item.classList.remove('selected');
        }
    });
}

function selectSlashMenuItem() {
    const items = slashMenu.querySelectorAll('.slash-menu-item');
    const selectedItem = items[selectedMenuIndex];
    if (selectedItem) {
        const type = selectedItem.dataset.type;
        convertBlockTo(currentSlashBlock, type);
        hideSlashMenu();
    }
}

// Click handler for slash menu
slashMenu.addEventListener('click', (e) => {
    const item = e.target.closest('.slash-menu-item');
    if (item && currentSlashBlock) {
        const type = item.dataset.type;
        convertBlockTo(currentSlashBlock, type);
        hideSlashMenu();
    }
});

function convertBlockTo(blockElement, newType) {
    const editable = blockElement.querySelector('[contenteditable="true"]');
    let currentText = '';
    
    if (editable) {
        currentText = editable.textContent || editable.innerText || '';
        // Remove the / character
        currentText = currentText.replace(/^\/\s*/, '').replace(/\/$/, '').trim();
    }
    
    // Create new block with the same content
    const newBlock = createBlock(newType);
    if (newType !== 'table' && newType !== 'flex-row') {
        newBlock.content = currentText;
    }
    
    const newElement = renderBlock(newBlock, isTemplateMode);
    
    // Get the index of current block
    const parent = blockElement.parentElement;
    const index = Array.from(parent.children).indexOf(blockElement);
    
    // Replace the block
    blockElement.replaceWith(newElement);
    
    // Focus the new block
    setTimeout(() => {
        focusBlock(newElement);
        feather.replace();
    }, 10);
    
    saveCurrentState();
}

function createNewBlockAfter(blockElement) {
    const newBlock = createBlock('text');
    const newElement = renderBlock(newBlock, isTemplateMode);
    
    // Insert after current block
    if (blockElement.nextElementSibling) {
        page.insertBefore(newElement, blockElement.nextElementSibling);
    } else {
        page.appendChild(newElement);
    }
    
    setTimeout(() => {
        feather.replace();
        focusBlock(newElement);
    }, 0);
    
    saveCurrentState();
}

function createNewTodoAfter(blockElement) {
    const newBlock = createBlock('todo');
    const newElement = renderBlock(newBlock, isTemplateMode);
    
    // Insert after current block
    if (blockElement.nextElementSibling) {
        page.insertBefore(newElement, blockElement.nextElementSibling);
    } else {
        page.appendChild(newElement);
    }
    
    setTimeout(() => {
        feather.replace();
        focusBlock(newElement);
    }, 0);
    
    saveCurrentState();
}

/* ---------------- Auto-save with Indicator ---------------- */
function saveCurrentState() {
    if (!activeTemplate) return;

    // Show saving indicator
    showSaveIndicator('saving');
    
    // Clear existing timeout
    if (saveTimeout) {
        clearTimeout(saveTimeout);
    }
    
    // Debounce save
    saveTimeout = setTimeout(() => {
        const blocks = extractBlocksFromPage();
        
        if (isTemplateMode) {
            data[activeTemplate].structure = blocks;
            console.log('Saved template structure:', data[activeTemplate].structure);
        } else {
            const date = formatDateForInput(currentDate);
            data[activeTemplate].entries[date] = blocks;
            console.log('Saved entry for', date, ':', data[activeTemplate].entries[date]);
        }

        saveData();
        showSaveIndicator('saved');
    }, 500);
}

function showSaveIndicator(state) {
    if (!saveIndicator) return;
    
    if (state === 'saving') {
        saveIndicator.className = 'save-indicator saving';
        saveIndicator.innerHTML = '<i data-feather="loader"></i><span>Saving...</span>';
    } else if (state === 'saved') {
        saveIndicator.className = 'save-indicator saved';
        saveIndicator.innerHTML = '<i data-feather="check-circle"></i><span>Saved</span>';
    } else if (state === 'error') {
        saveIndicator.className = 'save-indicator error';
        saveIndicator.innerHTML = '<i data-feather="alert-circle"></i><span>Error</span>';
    }
    
    feather.replace();
}

function extractBlocksFromPage() {
    const blocks = [];
    
    [...page.children].forEach(el => {
        if (el.classList && el.classList.contains('block')) {
            const extracted = extractBlock(el);
            if (extracted) {
                blocks.push(extracted);
            }
        }
    });
    
    console.log('Extracted blocks:', JSON.stringify(blocks, null, 2));
    return blocks;
}

function extractBlock(el) {
    if (!el || !el.dataset) return null;
    
    const type = el.dataset.type;
    const content = el.querySelector('.block-content');

    if (type === "heading") {
        return { type, content: content?.querySelector("h2")?.innerText || "" };
    }
    if (type === "text") {
        return { type, content: content?.querySelector("p")?.innerHTML || "" };
    }
    if (type === "bullet") {
        return { type, content: content?.querySelector("ul")?.innerHTML || "<li></li>" };
    }
    if (type === "todo") {
        const todoDiv = content?.querySelector(".todo-item");
        return {
            type,
            content: todoDiv?.querySelector("span")?.innerText || "",
            done: todoDiv?.querySelector("input")?.checked || false
        };
    }
    if (type === "table") {
        const rows = [...(content?.querySelectorAll("tr") || [])].map(tr =>
            [...tr.children].map(td => td.innerText)
        );
        return { type, content: rows.length > 0 ? rows : [["",""],[",",""]] };
    }
    if (type === "flex-row") {
        const children = [];
        
        // The flex-row-content is inside the block-content
        const flexRowContent = el.querySelector('.flex-row-content');
        
        if (flexRowContent) {
            // Get all direct children except the dropzone
            [...flexRowContent.children].forEach(child => {
                // Skip dropzone elements
                if (child.classList && 
                    child.classList.contains('block') && 
                    !child.classList.contains('flex-dropzone')) {
                    const extracted = extractBlock(child);
                    if (extracted) {
                        children.push(extracted);
                    }
                }
            });
        }
        
        console.log('Extracted flex-row with', children.length, 'children:', children);
        return { type, children };
    }
    
    return { type, content: "" };
}
