// Dashboard.jsx - Updated with persistent data
import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import FileUpload from "../components/FileUpload";
import ChatBox from "../components/ChatBox";
import { LogOut, Menu, X, Home, FileText, User, Upload, Trash2, Settings, Plus, Clock } from "lucide-react";
import api from "../api/axios";
import { use } from "react";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const { success, error } = useToast();
  const [nameuser, setUser] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState("chat");
  const [documents, setDocuments] = useState([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatHistory, setChatHistory] = useState(() => {
    // Load chat history from localStorage on initial render
    const saved = localStorage.getItem("chatHistory");
    return saved ? JSON.parse(saved) : [];
  });

  const menuItems = [
    { id: "chat", label: "Chat", icon: Home },
    { id: "documents", label: "Documents", icon: FileText },
    { id: "upload", label: "Upload", icon: Upload },
  ];



  useEffect(() => {
    // Only fetch user if we have a token
    const token = localStorage.getItem("token");
    if (!token) {
      return;
    }

    const fetchUser = async () => {
      try {
        const res = await api.get("/auth/me");
        setUser(res.data);
      } catch (error) {
        // Don't log 401 errors - they're handled by axios interceptor
        if (error.response?.status !== 401) {
          console.error("Failed to load user", error);
        }
      }
    };

    fetchUser();
  }, []);

  // Fetch documents from backend on component mount
  useEffect(() => {
    // Only fetch documents if we have a token
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }
    fetchDocuments();
  }, []);

  // Save chat history to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem("chatHistory", JSON.stringify(chatHistory));
  }, [chatHistory]);

  useEffect(() => {
    // Only load documents if we have a token
    const token = localStorage.getItem("token");
    if (!token) {
      return;
    }

    const loadDocuments = async () => {
      try {
        const response = await api.get('/documents');
        setDocuments(response.data);

        // If there's a document ID in the URL, use it
        const urlParams = new URLSearchParams(window.location.search);
        const docId = urlParams.get('docId');

        if (docId && response.data.some(doc => doc._id === docId)) {
          setSelectedDocumentId(docId);
        } else if (response.data.length > 0) {
          setSelectedDocumentId(response.data[0]._id);
        }
      } catch (error) {
        // Don't log 401 errors - they're handled by axios interceptor
        if (error.response?.status !== 401) {
          console.error('Error loading documents:', error);
        }
      }
    };

    loadDocuments();
  }, []);
  const fetchDocuments = async () => {
    // Only fetch if we have a token
    const token = localStorage.getItem("token");
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const response = await api.get("/documents");
      setDocuments(response.data);

      // Select the first document by default if none is selected
      if (response.data.length > 0 && !selectedDocumentId) {
        setSelectedDocumentId(response.data[0]._id);
      }
    } catch (error) {
      // Don't log 401 errors - they're handled by axios interceptor
      if (error.response?.status !== 401) {
        console.error("Error fetching documents:", error);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUploadSuccess = (documentId) => {
    // Update URL with the new document ID
    const url = new URL(window.location);
    url.searchParams.set('docId', documentId);
    window.history.pushState({}, '', url);

    // Refresh documents and select the new one
    fetchDocuments().then(() => {
      setSelectedDocumentId(documentId);
      setActiveTab("chat");
    });
  };

  const handleDeleteDocument = async (documentId, e) => {
    e.stopPropagation(); // Prevent event bubbling

    if (!window.confirm("Are you sure you want to delete this document?")) {
      return;
    }

    try {
      // Get document name before deletion for toast message
      const docToDelete = documents.find(doc => doc._id === documentId);
      const docName = docToDelete?.filename || "Document";

      await api.delete(`/documents/${documentId}`);

      // Update UI
      setDocuments(prev => {
        const newDocs = prev.filter(doc => doc._id !== documentId);
        // If the deleted document was selected, select another one
        if (selectedDocumentId === documentId) {
          setSelectedDocumentId(newDocs.length > 0 ? newDocs[0]._id : null);
        }
        return newDocs;
      });

      // Clear chat history for this document
      setChatHistory(prev => {
        const newHistory = { ...prev };
        delete newHistory[documentId];
        return newHistory;
      });

      // Show success toast
      success(`${docName} deleted successfully!`);

    } catch (err) {
      console.error("Error deleting document:", err);
      error(err.response?.data?.message || "Failed to delete document");
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="h-screen flex flex-col bg-[#090d16] text-gray-200 overflow-hidden">
      {/* Mobile Header */}
      <div className="lg:hidden bg-[#0c1220] border-b border-gray-800/60 p-4">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg"
          >
            {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Sidebar - Collapsed Icon Strip */}
        {!sidebarOpen && (
          <div className="hidden lg:flex flex-col items-center py-6 w-16 flex-shrink-0 border-r border-gray-800/40 bg-[#0c1220]/40 justify-between">
            <div className="flex flex-col items-center space-y-6 w-full">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-1 hover:bg-gray-800 rounded-xl transition-colors"
                title="Expand sidebar"
              >
                <img src="/icon.jpeg" alt="IntelliDocs" className="w-10 h-10 rounded-xl object-cover" />
              </button>

              {/* Navigation Icons */}
              <div className="flex flex-col items-center space-y-3 w-full px-2">
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      title={item.label}
                      className={`
                        p-2.5 rounded-xl transition-all duration-200
                        ${activeTab === item.id
                          ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                          : 'text-gray-400 hover:text-white hover:bg-gray-800/60'
                        }
                      `}
                    >
                      <Icon className="w-5 h-5" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsed Settings / Logout Button */}
            <div className="relative">
              {settingsOpen && (
                <div className="absolute bottom-0 left-full ml-3 p-2 bg-[#0c1220] border border-gray-800/80 rounded-xl shadow-2xl z-50 w-44">
                  <div className="px-3 py-1.5 text-[11px] font-semibold text-gray-400 border-b border-gray-800/60 mb-1">
                    Account Options
                  </div>
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded-lg transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
              <button
                onClick={() => setSettingsOpen(!settingsOpen)}
                title="Settings & Logout"
                className={`p-2.5 rounded-xl transition-colors ${
                  settingsOpen ? "bg-gray-800 text-white" : "text-gray-400 hover:text-white hover:bg-gray-800/60"
                }`}
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Sidebar - Expanded */}
        <div className={`
          fixed lg:relative inset-y-0 left-0 z-50
          ${sidebarOpen ? 'w-72 translate-x-0' : 'w-0 -translate-x-full lg:-translate-x-full'}
          transition-all duration-300 ease-in-out
          bg-[#0c1220] border-r border-gray-800/40 flex-shrink-0 overflow-hidden
        `}>
          <div className="flex flex-col h-full w-72">
            {/* Logo Header */}
            <div className="p-5 border-b border-gray-800/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src="/icon.jpeg" alt="IntelliDocs" className="w-10 h-10 rounded-xl object-cover shadow-md" />
                <span className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent tracking-tight">IntelliDocs</span>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 text-gray-400 hover:text-white hover:bg-gray-800 rounded-lg transition-colors"
                title="Collapse sidebar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>



            {/* Navigation */}
            <nav className="p-3 flex-shrink-0">
              <ul className="space-y-1.5">
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        onClick={() => setActiveTab(item.id)}
                        className={`
                          w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs
                          transition-all duration-200
                          ${activeTab === item.id
                            ? 'bg-gradient-to-r from-blue-600/20 to-indigo-600/20 text-white border-l-4 border-blue-500 font-semibold'
                            : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
                          }
                        `}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {/* Documents List - Gemini Style */}
            <div className="flex-1 overflow-y-auto px-3 py-2 border-t border-gray-800/40">
              <div className="flex items-center justify-between mb-2.5 px-2">
                <div className="flex items-center gap-1.5 text-gray-400">
                  <Clock className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Recent Documents</span>
                </div>
                <button
                  onClick={() => setActiveTab("upload")}
                  className="p-1 text-gray-400 hover:text-blue-400 hover:bg-blue-600/10 rounded-md transition-colors flex items-center gap-1 text-[10px] font-medium"
                  title="Upload New Document"
                >
                  <Plus className="w-3 h-3" />
                  <span>New</span>
                </button>
              </div>

              {loading ? (
                <div className="text-[11px] text-gray-500 px-2 py-2 animate-pulse">Loading documents...</div>
              ) : documents.length === 0 ? (
                <div className="p-3 my-2 text-center bg-[#090d16]/60 rounded-xl border border-gray-800/60">
                  <FileText className="w-6 h-6 text-gray-600 mx-auto mb-1.5 opacity-60" />
                  <h4 className="text-xs font-semibold text-gray-300 mb-0.5">No Documents Yet</h4>
                  <p className="text-[10px] text-gray-500 mb-2.5">Upload a PDF to start analyzing and querying</p>
                  <button
                    onClick={() => setActiveTab("upload")}
                    className="w-full py-1.5 px-2 bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 border border-blue-500/30 text-[11px] font-medium rounded-lg transition-all flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Upload Document</span>
                  </button>
                </div>
              ) : (
                <ul className="space-y-1">
                  {documents.map((doc) => (
                    <li key={doc._id} className="group relative">
                      <button
                        onClick={() => {
                          setSelectedDocumentId(doc._id);
                          setActiveTab("chat");
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-all ${
                          selectedDocumentId === doc._id
                            ? "bg-blue-600/15 text-blue-400 border border-blue-500/30 font-medium shadow-sm"
                            : "text-gray-400 hover:text-white hover:bg-gray-800/40"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0 pr-5">
                          <FileText className={`w-3.5 h-3.5 flex-shrink-0 ${selectedDocumentId === doc._id ? "text-blue-400" : "text-gray-500"}`} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs">{doc.originalName || doc.filename || doc.name || doc.title || "Document.pdf"}</p>
                          </div>
                        </div>
                      </button>
                      <button
                        onClick={(e) => handleDeleteDocument(doc._id, e)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-red-400 hover:bg-red-950/40 rounded-md opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Delete document"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* User Profile - Touches the bottom */}
            <div className="p-3 border-t border-gray-800/40 mt-auto bg-[#090d16]/40 relative">
              {/* Settings Dropdown Menu */}
              {settingsOpen && (
                <div className="absolute bottom-full left-3 right-3 mb-2 p-2 bg-[#0c1220] border border-gray-800/80 rounded-xl shadow-2xl z-50">
                  <div className="px-3 py-1 text-[10px] font-semibold text-gray-400 border-b border-gray-800/60 mb-1 uppercase tracking-wider">
                    Account Options
                  </div>
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded-lg transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium text-white text-xs truncate">{nameuser?.name || user?.name || "User"}</h3>
                    <p className="text-[10px] text-gray-500 truncate">{nameuser?.email || user?.email || ""}</p>
                  </div>
                </div>

                {/* Settings Gear Button */}
                <button
                  onClick={() => setSettingsOpen(!settingsOpen)}
                  className={`p-1.5 rounded-lg transition-colors flex-shrink-0 ${
                    settingsOpen ? "bg-gray-800 text-white" : "text-gray-400 hover:text-white hover:bg-gray-800/60"
                  }`}
                  title="Settings & Logout"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Overlay for mobile */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 lg:hidden z-40"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#090d16]">
          {/* Content Area - Fixed height container */}
          <main className="flex-1 overflow-hidden flex flex-col">
            <div className={`flex-1 overflow-hidden ${activeTab === "chat" ? "p-0" : "p-4 lg:p-6"}`}>
              {activeTab === "chat" && (
                <div className="h-full flex flex-col">
                  <ChatBox
                    selectedDocumentId={selectedDocumentId}
                    chatHistory={chatHistory}
                    setChatHistory={setChatHistory}
                    sidebarOpen={sidebarOpen}
                    setSidebarOpen={setSidebarOpen}
                    userName={nameuser?.name || user?.name || "User"}
                  />
                </div>
              )}

              {activeTab === "upload" && (
                <div className="h-full flex items-center justify-center">
                  <div className="w-full max-w-4xl">
                    <FileUpload onUploadSuccess={handleUploadSuccess} />
                  </div>
                </div>
              )}

              {activeTab === "documents" && (
                <div className="h-full overflow-y-auto">
                  <div className="w-full max-w-6xl mx-auto">
                    <div className="bg-[#0c1220] rounded-2xl border border-gray-800/40 p-6">
                      <div className="flex items-center justify-between mb-6">
                        <div>
                          <h2 className="text-xl font-semibold text-white">My Documents</h2>
                          <p className="text-gray-400">All uploaded PDF files</p>
                        </div>
                        <button
                          onClick={() => setActiveTab("upload")}
                          className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all"
                        >
                          Upload New
                        </button>
                      </div>

                      {loading ? (
                        <div className="text-center py-12">
                          <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mb-4"></div>
                          <p className="text-gray-400">Loading documents...</p>
                        </div>
                      ) : documents.length === 0 ? (
                        <div className="text-center py-12">
                          <FileText className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                          <h3 className="text-lg font-medium text-gray-400 mb-2">No documents yet</h3>
                          <p className="text-gray-500 mb-6">Upload your first PDF to get started</p>
                          <button
                            onClick={() => setActiveTab("upload")}
                            className="px-6 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all"
                          >
                            Upload Document
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {documents.map((doc) => (
                            <div
                              key={doc._id}
                              className={`p-5 rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl ${selectedDocumentId === doc._id
                                  ? 'glass border-blue-500/50 bg-blue-900/10 shadow-[0_0_20px_rgba(59,130,246,0.15)]'
                                  : 'glass-card border-gray-800/50 hover:border-gray-700'
                                }`}
                            >
                              <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center gap-3">
                                  <FileText className="w-8 h-8 text-blue-400" />
                                  <div className="flex-1 min-w-0">
                                    <h3 className="font-medium text-white truncate">{doc.originalName || doc.filename || doc.name || doc.title || "Document.pdf"}</h3>
                                    <p className="text-xs text-gray-400">{formatFileSize(doc.size)}</p>
                                  </div>
                                </div>
                                <button
                                  onClick={(e) => handleDeleteDocument(doc._id, e)}
                                  className="p-1 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              <p className="text-xs text-gray-500 mb-3">
                                Uploaded: {formatDate(doc.uploadDate)}
                              </p>

                              <div className="flex gap-2">
                                <button
                                  onClick={() => {
                                    setSelectedDocumentId(doc._id);
                                    setActiveTab("chat");
                                  }}
                                  className="flex-1 px-3 py-1.5 text-sm bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-lg hover:from-blue-700 hover:to-indigo-700 transition-all"
                                >
                                  Chat with this
                                </button>
                                <button
                                  onClick={() => setSelectedDocumentId(doc._id)}
                                  className="px-3 py-1.5 text-sm bg-gray-700 text-gray-300 rounded-lg hover:bg-gray-600 transition-colors"
                                >
                                  Select
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}