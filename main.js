const electron = require("electron");
const { app, BrowserWindow, ipcMain } = electron;
const path = require("path");
const fs = require("fs");

let dataDir;
let mainWindow;
let appData = {
  sections: [{ id: "1", name: "General" }],
  notebooks: [],
};
let fsWatcher = null;

// Helper function to sanitize names for file system
function sanitizeName(name) {
  return name.replace(/[^a-z0-9]/gi, "_").toLowerCase();
}

// Store HTML as-is (no conversion needed)
function htmlToPlainText(html) {
  return html;
}

// Load HTML as-is (no conversion needed)
function plainTextToHtml(text) {
  if (!text || text.trim() === "") {
    return "<p>Start writing...</p>";
  }
  return text;
}

// Load data from directory structure
function loadData() {
  try {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
      // Create default General section
      const generalPath = path.join(dataDir, "general");
      fs.mkdirSync(generalPath, { recursive: true });
      return;
    }

    appData.sections = [];
    appData.notebooks = [];

    // Read all section directories
    const sections = fs
      .readdirSync(dataDir, { withFileTypes: true })
      .filter((dirent) => dirent.isDirectory());

    sections.forEach((sectionDir, sectionIndex) => {
      const sectionName = sectionDir.name;
      const sectionId = String(sectionIndex + 1);
      const sectionPath = path.join(dataDir, sectionName);

      // Add section
      appData.sections.push({
        id: sectionId,
        name:
          sectionName.charAt(0).toUpperCase() +
          sectionName.slice(1).replace(/_/g, " "),
      });

      // Read all notebook directories in this section
      const notebooks = fs
        .readdirSync(sectionPath, { withFileTypes: true })
        .filter((dirent) => dirent.isDirectory());

      notebooks.forEach((notebookDir) => {
        const notebookName = notebookDir.name;
        const notebookPath = path.join(sectionPath, notebookName);
        const notebookId = `${sectionId}-${notebookName}`;

        // Read all page files
        const pageFiles = fs
          .readdirSync(notebookPath)
          .filter((file) => file.endsWith(".txt"))
          .sort((a, b) => {
            const numA = parseInt(a.match(/\d+/)?.[0] || "0");
            const numB = parseInt(b.match(/\d+/)?.[0] || "0");
            return numA - numB;
          });

        const pages = pageFiles.map((file) => {
          const filePath = path.join(notebookPath, file);
          const plainText = fs.readFileSync(filePath, "utf8");
          return plainTextToHtml(plainText);
        });

        // Read metadata if exists
        const metadataPath = path.join(notebookPath, ".metadata.json");
        let metadata = {};
        if (fs.existsSync(metadataPath)) {
          metadata = JSON.parse(fs.readFileSync(metadataPath, "utf8"));
        }

        appData.notebooks.push({
          id: notebookId,
          title: notebookName.replace(/_/g, " "),
          sectionId: sectionId,
          pages: pages.length > 0 ? pages : ["<p>Start writing...</p>"],
          titlePageIndex: metadata.titlePageIndex,
        });
      });
    });
  } catch (error) {
    console.error("Error loading data:", error);
  }
}

// Save data to directory structure
function saveData() {
  try {
    // Ensure data directory exists
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Create/update sections and notebooks
    appData.sections.forEach((section) => {
      const sectionPath = path.join(dataDir, sanitizeName(section.name));
      if (!fs.existsSync(sectionPath)) {
        fs.mkdirSync(sectionPath, { recursive: true });
      }

      // Get notebooks for this section
      const sectionNotebooks = appData.notebooks.filter(
        (n) => n.sectionId === section.id,
      );

      sectionNotebooks.forEach((notebook) => {
        const notebookPath = path.join(
          sectionPath,
          sanitizeName(notebook.title),
        );
        if (!fs.existsSync(notebookPath)) {
          fs.mkdirSync(notebookPath, { recursive: true });
        }

        // Save each page as a separate file (convert HTML to plain text)
        notebook.pages.forEach((page, index) => {
          const pageFile = path.join(notebookPath, `page_${index + 1}.txt`);
          const plainText = htmlToPlainText(page);
          fs.writeFileSync(pageFile, plainText, "utf8");
        });

        // Save metadata
        const metadata = {
          titlePageIndex: notebook.titlePageIndex,
        };
        const metadataPath = path.join(notebookPath, ".metadata.json");
        fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
      });
    });
  } catch (error) {
    console.error("Error saving data:", error);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  mainWindow.loadFile("index.html");

  // Watch for file system changes
  startFileWatcher();
}

// Watch the data directory for changes
function startFileWatcher() {
  if (fsWatcher) {
    fsWatcher.close();
  }

  try {
    fsWatcher = fs.watch(
      dataDir,
      { recursive: true },
      (eventType, filename) => {
        // Reload data when files change
        console.log(`File system change detected: ${eventType} - ${filename}`);
        loadData();

        // Notify renderer process to refresh
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("data-changed", appData);
        }
      },
    );
  } catch (error) {
    console.error("Error setting up file watcher:", error);
  }
}

if (app) {
  app.whenReady().then(() => {
    dataDir = path.join(app.getPath("userData"), "notebooks-data");
    loadData();

    ipcMain.handle("get-data", () => {
      return appData;
    });

    ipcMain.handle("save-data", (event, data) => {
      appData = data;
      saveData();
      return { success: true };
    });

    ipcMain.handle("create-notebook", (event, notebook) => {
      appData.notebooks.push(notebook);
      saveData();
      return { success: true, notebook };
    });

    ipcMain.handle("update-notebook", (event, notebookId, updates) => {
      const index = appData.notebooks.findIndex((n) => n.id === notebookId);
      if (index !== -1) {
        appData.notebooks[index] = { ...appData.notebooks[index], ...updates };
        saveData();
        return { success: true };
      }
      return { success: false };
    });

    ipcMain.handle("delete-notebook", (event, notebookId) => {
      const notebook = appData.notebooks.find((n) => n.id === notebookId);
      if (notebook) {
        // Delete notebook directory
        const section = appData.sections.find(
          (s) => s.id === notebook.sectionId,
        );
        if (section) {
          const notebookPath = path.join(
            dataDir,
            sanitizeName(section.name),
            sanitizeName(notebook.title),
          );
          if (fs.existsSync(notebookPath)) {
            fs.rmSync(notebookPath, { recursive: true, force: true });
          }
        }
      }
      appData.notebooks = appData.notebooks.filter((n) => n.id !== notebookId);
      return { success: true };
    });

    ipcMain.handle("create-section", (event, section) => {
      appData.sections.push(section);
      const sectionPath = path.join(dataDir, sanitizeName(section.name));
      if (!fs.existsSync(sectionPath)) {
        fs.mkdirSync(sectionPath, { recursive: true });
      }
      return { success: true, section };
    });

    createWindow();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}

// Made with Bob
