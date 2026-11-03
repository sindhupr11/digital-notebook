// Application State
let appData = {
    sections: [],
    notebooks: []
};

let currentNotebook = null;
let currentPage = 0;
let currentNotebookId = null;
let renameNotebookId = null;

// Initialize app
async function init() {
    appData = await window.electronAPI.getData();
    renderDashboard();
    setupEventListeners();
    setupFileWatcher();
}

// Setup file system watcher
function setupFileWatcher() {
    window.electronAPI.onDataChanged((newData) => {
        console.log('File system change detected, refreshing data...');
        appData = newData;
        
        // If on dashboard, refresh it
        if (document.getElementById('dashboard').classList.contains('active')) {
            renderDashboard();
        } else if (currentNotebook) {
            // If in a notebook, check if it still exists
            const notebookStillExists = appData.notebooks.find(n => n.id === currentNotebookId);
            if (!notebookStillExists) {
                // Notebook was deleted, go back to dashboard
                alert('This notebook was deleted from the file system.');
                backToDashboard();
            } else {
                // Update current notebook reference
                currentNotebook = notebookStillExists;
                renderPageThumbnails();
            }
        }
    });
}

// Setup Event Listeners
function setupEventListeners() {
    // Dashboard buttons
    document.getElementById('createNotebookBtn').addEventListener('click', showCreateNotebookModal);
    document.getElementById('createSectionBtn').addEventListener('click', showCreateSectionModal);
    
    // Notebook modal
    document.getElementById('cancelNotebookBtn').addEventListener('click', hideCreateNotebookModal);
    document.getElementById('confirmNotebookBtn').addEventListener('click', createNotebook);
    
    // Section modal
    document.getElementById('cancelSectionBtn').addEventListener('click', hideCreateSectionModal);
    document.getElementById('confirmSectionBtn').addEventListener('click', createSection);
    
    // Editor buttons
    document.getElementById('backToDashboard').addEventListener('click', backToDashboard);
    document.getElementById('prevPageBtn').addEventListener('click', prevPage);
    document.getElementById('nextPageBtn').addEventListener('click', nextPage);
    document.getElementById('lastPageBtn').addEventListener('click', lastPage);
    document.getElementById('newPageBtn').addEventListener('click', newPage);
    document.getElementById('searchBtn').addEventListener('click', showSearchModal);
    document.getElementById('toggleSidebar').addEventListener('click', toggleSidebar);
    document.getElementById('floatingToggle').addEventListener('click', toggleSidebar);
    
    // Search modal
    document.getElementById('closeSearchBtn').addEventListener('click', hideSearchModal);
    document.getElementById('searchInput').addEventListener('input', performSearch);
    
    // Rename modal
    document.getElementById('cancelRenameBtn').addEventListener('click', hideRenameModal);
    document.getElementById('confirmRenameBtn').addEventListener('click', confirmRename);
    
    // Editor toolbar
    setupToolbar();
    
    // Editor content
    document.getElementById('editorContent').addEventListener('input', saveCurrentPage);
    
    // Close modals on outside click
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
            }
        });
    });
}

// Setup Toolbar
function setupToolbar() {
    // Basic formatting buttons
    document.querySelectorAll('.toolbar-btn[data-command]').forEach(btn => {
        btn.addEventListener('click', () => {
            const command = btn.getAttribute('data-command');
            document.execCommand(command, false, null);
            document.getElementById('editorContent').focus();
        });
    });
    
    // Font family
    document.getElementById('fontFamily').addEventListener('change', (e) => {
        document.execCommand('fontName', false, e.target.value);
        document.getElementById('editorContent').focus();
    });
    
    // Font size
    document.getElementById('fontSize').addEventListener('change', (e) => {
        document.execCommand('fontSize', false, e.target.value);
        document.getElementById('editorContent').focus();
    });
    
    // Text color
    document.getElementById('textColor').addEventListener('change', (e) => {
        document.execCommand('foreColor', false, e.target.value);
        document.getElementById('editorContent').focus();
    });
    
    // Highlight color
    document.getElementById('highlightColor').addEventListener('change', (e) => {
        document.execCommand('hiliteColor', false, e.target.value);
        document.getElementById('editorContent').focus();
    });
    
    // Checklist button
    document.getElementById('checklistBtn').addEventListener('click', () => {
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.style.marginRight = '5px';
            range.insertNode(checkbox);
            range.collapse(false);
        }
        document.getElementById('editorContent').focus();
    });
    
    // Drawing tools
    document.getElementById('insertLineBtn').addEventListener('click', () => insertShape('line'));
    document.getElementById('insertRectBtn').addEventListener('click', () => insertShape('rect'));
    document.getElementById('insertCircleBtn').addEventListener('click', () => insertShape('circle'));
}

// Insert shapes
function insertShape(type) {
    const editor = document.getElementById('editorContent');
    const shape = document.createElement('div');
    shape.className = `shape-element shape-${type}`;
    shape.contentEditable = 'false';
    
    // Set initial size and position
    if (type === 'line') {
        shape.style.width = '200px';
        shape.style.height = '2px';
    } else if (type === 'rect') {
        shape.style.width = '150px';
        shape.style.height = '100px';
    } else if (type === 'circle') {
        shape.style.width = '100px';
        shape.style.height = '100px';
    }
    
    shape.style.left = '50px';
    shape.style.top = '50px';
    
    // Add delete button
    addDeleteButton(shape);
    
    // Add resize handles
    addResizeHandles(shape);
    
    // Make draggable
    makeDraggable(shape);
    
    editor.appendChild(shape);
    editor.focus();
}

// Add delete button to shapes
function addDeleteButton(element) {
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'shape-delete-btn';
    deleteBtn.innerHTML = '×';
    deleteBtn.style.position = 'absolute';
    deleteBtn.style.top = '-10px';
    deleteBtn.style.right = '-10px';
    deleteBtn.style.width = '20px';
    deleteBtn.style.height = '20px';
    deleteBtn.style.background = '#e74c3c';
    deleteBtn.style.color = 'white';
    deleteBtn.style.border = 'none';
    deleteBtn.style.borderRadius = '50%';
    deleteBtn.style.cursor = 'pointer';
    deleteBtn.style.fontSize = '16px';
    deleteBtn.style.lineHeight = '1';
    deleteBtn.style.padding = '0';
    deleteBtn.style.zIndex = '1002';
    deleteBtn.title = 'Delete shape';
    
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm('Delete this shape?')) {
            element.remove();
        }
    });
    
    element.appendChild(deleteBtn);
}

// Add resize handles to shapes
function addResizeHandles(element) {
    const positions = ['nw', 'ne', 'sw', 'se'];
    
    positions.forEach(pos => {
        const handle = document.createElement('div');
        handle.className = `resize-handle resize-${pos}`;
        handle.style.position = 'absolute';
        handle.style.width = '10px';
        handle.style.height = '10px';
        handle.style.background = '#3498db';
        handle.style.border = '1px solid white';
        handle.style.borderRadius = '50%';
        handle.style.cursor = `${pos}-resize`;
        handle.style.zIndex = '1000';
        
        // Position handles
        if (pos === 'nw') {
            handle.style.top = '-5px';
            handle.style.left = '-5px';
        } else if (pos === 'ne') {
            handle.style.top = '-5px';
            handle.style.right = '-5px';
        } else if (pos === 'sw') {
            handle.style.bottom = '-5px';
            handle.style.left = '-5px';
        } else if (pos === 'se') {
            handle.style.bottom = '-5px';
            handle.style.right = '-5px';
        }
        
        handle.addEventListener('mousedown', (e) => {
            e.stopPropagation();
            startResize(e, element, pos);
        });
        
        element.appendChild(handle);
    });
}

// Resize functionality
function startResize(e, element, position) {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = parseInt(element.style.width);
    const startHeight = parseInt(element.style.height);
    const startLeft = parseInt(element.style.left);
    const startTop = parseInt(element.style.top);
    
    function doResize(e) {
        const deltaX = e.clientX - startX;
        const deltaY = e.clientY - startY;
        
        if (position.includes('e')) {
            element.style.width = (startWidth + deltaX) + 'px';
        }
        if (position.includes('w')) {
            element.style.width = (startWidth - deltaX) + 'px';
            element.style.left = (startLeft + deltaX) + 'px';
        }
        if (position.includes('s')) {
            element.style.height = (startHeight + deltaY) + 'px';
        }
        if (position.includes('n')) {
            element.style.height = (startHeight - deltaY) + 'px';
            element.style.top = (startTop + deltaY) + 'px';
        }
    }
    
    function stopResize() {
        document.removeEventListener('mousemove', doResize);
        document.removeEventListener('mouseup', stopResize);
    }
    
    document.addEventListener('mousemove', doResize);
    document.addEventListener('mouseup', stopResize);
}

// Make shapes draggable
function makeDraggable(element) {
    let pos1 = 0, pos2 = 0, pos3 = 0, pos4 = 0;
    
    element.onmousedown = dragMouseDown;
    
    function dragMouseDown(e) {
        // Don't drag if clicking on resize handle
        if (e.target.classList.contains('resize-handle')) {
            return;
        }
        
        e.preventDefault();
        pos3 = e.clientX;
        pos4 = e.clientY;
        document.onmouseup = closeDragElement;
        document.onmousemove = elementDrag;
    }
    
    function elementDrag(e) {
        e.preventDefault();
        pos1 = pos3 - e.clientX;
        pos2 = pos4 - e.clientY;
        pos3 = e.clientX;
        pos4 = e.clientY;
        element.style.top = (element.offsetTop - pos2) + 'px';
        element.style.left = (element.offsetLeft - pos1) + 'px';
    }
    
    function closeDragElement() {
        document.onmouseup = null;
        document.onmousemove = null;
    }
}

// Dashboard Functions
function renderDashboard() {
    const container = document.getElementById('sectionsContainer');
    container.innerHTML = '';
    
    if (appData.sections.length === 0) {
        container.innerHTML = '<div class="empty-section"><p>No sections yet. Create one to get started!</p></div>';
        return;
    }
    
    appData.sections.forEach(section => {
        const sectionDiv = document.createElement('div');
        sectionDiv.className = 'section';
        
        const sectionNotebooks = appData.notebooks.filter(n => n.sectionId === section.id);
        
        sectionDiv.innerHTML = `
            <div class="section-header">
                <h2>${section.name}</h2>
            </div>
            <div class="notebooks-grid" id="section-${section.id}">
                ${sectionNotebooks.length === 0 ? 
                    '<div class="empty-section"><p>No notebooks in this section</p></div>' : 
                    ''}
            </div>
        `;
        
        container.appendChild(sectionDiv);
        
        // Render notebooks
        sectionNotebooks.forEach(notebook => {
            renderNotebookCard(notebook, section.id);
        });
    });
}

function renderNotebookCard(notebook, sectionId) {
    const grid = document.getElementById(`section-${sectionId}`);
    if (!grid) return;
    
    // Remove empty message if exists
    const emptyMsg = grid.querySelector('.empty-section');
    if (emptyMsg) emptyMsg.remove();
    
    const card = document.createElement('div');
    card.className = 'notebook-card';
    card.innerHTML = `
        <div class="notebook-menu">
            <button class="menu-btn" onclick="toggleMenu('${notebook.id}')">⋮</button>
            <div class="dropdown-menu" id="menu-${notebook.id}">
                <button class="dropdown-item" onclick="renameNotebook('${notebook.id}')">Rename</button>
                <button class="dropdown-item" onclick="deleteNotebook('${notebook.id}')">Delete</button>
            </div>
        </div>
        <div class="notebook-icon">📓</div>
        <div class="notebook-title">${notebook.title}</div>
        <div class="notebook-pages">${notebook.pages.length} page${notebook.pages.length !== 1 ? 's' : ''}</div>
    `;
    
    card.addEventListener('click', (e) => {
        if (!e.target.closest('.notebook-menu')) {
            openNotebook(notebook.id);
        }
    });
    
    grid.appendChild(card);
}

// Modal Functions
function showCreateNotebookModal() {
    const modal = document.getElementById('createNotebookModal');
    const select = document.getElementById('sectionSelect');
    
    // Populate sections
    select.innerHTML = appData.sections.map(s => 
        `<option value="${s.id}">${s.name}</option>`
    ).join('');
    
    modal.classList.add('active');
    document.getElementById('notebookNameInput').focus();
}

function hideCreateNotebookModal() {
    document.getElementById('createNotebookModal').classList.remove('active');
    document.getElementById('notebookNameInput').value = '';
}

function showCreateSectionModal() {
    document.getElementById('createSectionModal').classList.add('active');
    document.getElementById('sectionNameInput').focus();
}

function hideCreateSectionModal() {
    document.getElementById('createSectionModal').classList.remove('active');
    document.getElementById('sectionNameInput').value = '';
}

function showSearchModal() {
    document.getElementById('searchModal').classList.add('active');
    document.getElementById('searchInput').focus();
}

function hideSearchModal() {
    document.getElementById('searchModal').classList.remove('active');
    document.getElementById('searchInput').value = '';
    document.getElementById('searchResults').innerHTML = '';
}

function showRenameModal(notebookId) {
    renameNotebookId = notebookId;
    const notebook = appData.notebooks.find(n => n.id === notebookId);
    if (notebook) {
        document.getElementById('renameInput').value = notebook.title;
        document.getElementById('renameModal').classList.add('active');
        document.getElementById('renameInput').focus();
    }
}

function hideRenameModal() {
    document.getElementById('renameModal').classList.remove('active');
    document.getElementById('renameInput').value = '';
    renameNotebookId = null;
}

// CRUD Operations
async function createNotebook() {
    const name = document.getElementById('notebookNameInput').value.trim();
    const sectionId = document.getElementById('sectionSelect').value;
    
    if (!name) {
        alert('Please enter a notebook name');
        return;
    }
    
    // Create notebook with title page as first page
    const titlePageContent = `
        <div style="display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100%; text-align: center;">
            <h1 style="font-size: 48px; margin-bottom: 20px; font-weight: 700; color: white;">${name}</h1>
            <p style="font-size: 20px; opacity: 0.9; color: white;">Created on ${new Date().toLocaleDateString()}</p>
        </div>
    `;
    
    const notebook = {
        id: Date.now().toString(),
        title: name,
        sectionId: sectionId,
        pages: [titlePageContent, '<p>Start writing...</p>'],
        titlePageIndex: 0  // Mark which page is the title page
    };
    
    await window.electronAPI.createNotebook(notebook);
    appData.notebooks.push(notebook);
    
    hideCreateNotebookModal();
    renderDashboard();
}

async function createSection() {
    const name = document.getElementById('sectionNameInput').value.trim();
    
    if (!name) {
        alert('Please enter a section name');
        return;
    }
    
    const section = {
        id: Date.now().toString(),
        name: name
    };
    
    await window.electronAPI.createSection(section);
    appData.sections.push(section);
    
    hideCreateSectionModal();
    renderDashboard();
}

async function deleteNotebook(notebookId) {
    if (confirm('Are you sure you want to delete this notebook?')) {
        await window.electronAPI.deleteNotebook(notebookId);
        appData.notebooks = appData.notebooks.filter(n => n.id !== notebookId);
        renderDashboard();
    }
}

async function confirmRename() {
    const newName = document.getElementById('renameInput').value.trim();
    
    if (!newName) {
        alert('Please enter a name');
        return;
    }
    
    await window.electronAPI.updateNotebook(renameNotebookId, { title: newName });
    const notebook = appData.notebooks.find(n => n.id === renameNotebookId);
    if (notebook) {
        notebook.title = newName;
    }
    
    hideRenameModal();
    renderDashboard();
}

// Notebook Editor Functions
function openNotebook(notebookId) {
    currentNotebookId = notebookId;
    currentNotebook = appData.notebooks.find(n => n.id === notebookId);
    
    if (!currentNotebook) return;
    
    currentPage = 0;
    
    document.getElementById('dashboard').classList.remove('active');
    document.getElementById('notebookView').classList.add('active');
    
    document.getElementById('notebookTitle').textContent = currentNotebook.title;
    renderPageThumbnails();
    loadPage(currentPage);
    updatePageNavigation();
}

// Render page thumbnails in sidebar
function renderPageThumbnails() {
    const pageList = document.getElementById('pageList');
    pageList.innerHTML = '';
    
    if (!currentNotebook) return;
    
    currentNotebook.pages.forEach((page, index) => {
        const thumbnail = document.createElement('div');
        thumbnail.className = 'page-thumbnail';
        if (index === currentPage) {
            thumbnail.classList.add('active');
        }
        
        // Extract page title and first line
        const { title, firstLine } = extractPageTitleAndFirstLine(page, index);
        
        thumbnail.innerHTML = `
            <div class="page-thumbnail-number">${title}</div>
            <div class="page-thumbnail-content">${firstLine}</div>
        `;
        
        thumbnail.addEventListener('click', () => {
            saveCurrentPage();
            loadPage(index);
        });
        
        pageList.appendChild(thumbnail);
    });
}

// Extract page title from first heading and get first line of content
function extractPageTitleAndFirstLine(pageContent, pageIndex) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = pageContent;
    
    // Look for first heading (h1-h6)
    const heading = tempDiv.querySelector('h1, h2, h3, h4, h5, h6');
    let title = `Page ${pageIndex + 1}`;
    
    if (heading && heading.textContent.trim()) {
        title = heading.textContent.trim();
        heading.remove(); // Remove heading to get remaining content
    }
    
    // Get first line of content after heading
    let firstLine = 'Empty page';
    
    // Get all child nodes and find first text-containing element
    const children = Array.from(tempDiv.children);
    for (let child of children) {
        const text = child.textContent.trim();
        if (text) {
            firstLine = text.substring(0, 60);
            break;
        }
    }
    
    // If no children with text, try getting direct text content
    if (firstLine === 'Empty page') {
        const textContent = (tempDiv.textContent || tempDiv.innerText || '').trim();
        if (textContent) {
            firstLine = textContent.substring(0, 60);
        }
    }
    
    return { title, firstLine };
}

// Toggle sidebar
function toggleSidebar() {
    const sidebar = document.getElementById('pageSidebar');
    const toggleBtn = document.getElementById('toggleSidebar');
    const floatingBtn = document.getElementById('floatingToggle');
    
    sidebar.classList.toggle('collapsed');
    const isCollapsed = sidebar.classList.contains('collapsed');
    
    toggleBtn.textContent = isCollapsed ? '▶' : '◀';
    floatingBtn.style.display = isCollapsed ? 'block' : 'none';
}

function backToDashboard() {
    saveCurrentPage();
    document.getElementById('notebookView').classList.remove('active');
    document.getElementById('dashboard').classList.add('active');
    currentNotebook = null;
    currentNotebookId = null;
    renderDashboard();
}

function loadPage(pageIndex) {
    if (!currentNotebook || pageIndex < 0 || pageIndex >= currentNotebook.pages.length) return;
    
    currentPage = pageIndex;
    const editor = document.getElementById('editorContent');
    editor.innerHTML = currentNotebook.pages[pageIndex];
    
    // Apply title page styling if this is the title page
    if (currentNotebook.titlePageIndex !== undefined && pageIndex === currentNotebook.titlePageIndex) {
        editor.classList.add('title-page');
        editor.contentEditable = 'true';  // Keep editable but styled differently
    } else {
        editor.classList.remove('title-page');
        editor.contentEditable = 'true';
    }
    
    updatePageNavigation();
}

async function saveCurrentPage() {
    if (!currentNotebook) return;
    
    const content = document.getElementById('editorContent').innerHTML;
    currentNotebook.pages[currentPage] = content;
    
    await window.electronAPI.updateNotebook(currentNotebookId, { pages: currentNotebook.pages });
    renderPageThumbnails();
}

function updatePageNavigation() {
    if (!currentNotebook) return;
    
    document.getElementById('currentPage').textContent = currentPage + 1;
    document.getElementById('totalPages').textContent = currentNotebook.pages.length;
    
    document.getElementById('prevPageBtn').disabled = currentPage === 0;
    document.getElementById('nextPageBtn').disabled = currentPage === currentNotebook.pages.length - 1;
    
    // Update active thumbnail
    document.querySelectorAll('.page-thumbnail').forEach((thumb, index) => {
        if (index === currentPage) {
            thumb.classList.add('active');
        } else {
            thumb.classList.remove('active');
        }
    });
}

function prevPage() {
    if (currentPage > 0) {
        saveCurrentPage();
        loadPage(currentPage - 1);
    }
}

function nextPage() {
    if (currentPage < currentNotebook.pages.length - 1) {
        saveCurrentPage();
        loadPage(currentPage + 1);
    }
}

function lastPage() {
    if (currentNotebook) {
        saveCurrentPage();
        loadPage(currentNotebook.pages.length - 1);
    }
}

async function newPage() {
    if (!currentNotebook) return;
    
    saveCurrentPage();
    currentNotebook.pages.push('<p>Start writing...</p>');
    await window.electronAPI.updateNotebook(currentNotebookId, { pages: currentNotebook.pages });
    renderPageThumbnails();
    loadPage(currentNotebook.pages.length - 1);
}

// Search Function
function performSearch() {
    const query = document.getElementById('searchInput').value.toLowerCase().trim();
    const resultsDiv = document.getElementById('searchResults');
    
    if (!query || !currentNotebook) {
        resultsDiv.innerHTML = '';
        return;
    }
    
    const results = [];
    currentNotebook.pages.forEach((page, index) => {
        const text = page.replace(/<[^>]*>/g, '').toLowerCase();
        if (text.includes(query)) {
            const preview = text.substring(0, 100) + '...';
            results.push({ page: index, preview });
        }
    });
    
    if (results.length === 0) {
        resultsDiv.innerHTML = '<p style="color: #7f8c8d; padding: 10px;">No results found</p>';
        return;
    }
    
    resultsDiv.innerHTML = results.map(result => `
        <div class="search-result-item" onclick="goToPage(${result.page})">
            <div class="search-result-page">Page ${result.page + 1}</div>
            <div class="search-result-preview">${result.preview}</div>
        </div>
    `).join('');
}

function goToPage(pageIndex) {
    hideSearchModal();
    saveCurrentPage();
    loadPage(pageIndex);
}

// Global functions for onclick handlers
window.toggleMenu = function(notebookId) {
    const menu = document.getElementById(`menu-${notebookId}`);
    document.querySelectorAll('.dropdown-menu').forEach(m => {
        if (m !== menu) m.classList.remove('active');
    });
    menu.classList.toggle('active');
};

window.renameNotebook = function(notebookId) {
    showRenameModal(notebookId);
};

window.deleteNotebook = deleteNotebook;
window.goToPage = goToPage;

// Close dropdowns when clicking outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.notebook-menu')) {
        document.querySelectorAll('.dropdown-menu').forEach(m => {
            m.classList.remove('active');
        });
    }
});

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Made with Bob
