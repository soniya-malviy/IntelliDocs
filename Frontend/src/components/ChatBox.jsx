// ChatBox.jsx - Updated with persistent chat
import React from "react";
import { useState, useEffect, useRef } from "react";
import { Send, Bot, User, Sparkles, Copy, CheckCircle, RefreshCw, ChevronDown, BookOpen, Lightbulb, FileText, CheckCircle2, Menu } from "lucide-react";
import api from "../api/axios";

export default function ChatBox({ selectedDocumentId, selectedDocumentName, chatHistory = [], setChatHistory, sidebarOpen, setSidebarOpen, userName = "User" }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState(null);

  // Load messages for selected document when it changes
  useEffect(() => {
    // Load messages from localStorage for the selected document
    if (selectedDocumentId) {
      const savedMessages = localStorage.getItem(`chat_${selectedDocumentId}`);
      if (savedMessages) {
        setMessages(JSON.parse(savedMessages));
      } else {
        setMessages([]);
      }
    }
  }, [selectedDocumentId]);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    if (selectedDocumentId && messages.length > 0) {
      localStorage.setItem(`chat_${selectedDocumentId}`, JSON.stringify(messages));
    }
  }, [messages, selectedDocumentId]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Check if user has scrolled up
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = container;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
      setShowScrollButton(!isNearBottom);
    };

    container.addEventListener('scroll', handleScroll);
    return () => container.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

const askQuestion = async () => {
  if (!question.trim()) return;

  if (!selectedDocumentId) {
    alert("Please select a document first");
    return;
  }

  const userMessage = {
    type: "user",
    text: question,
    timestamp: new Date().toISOString()
  };

  setMessages(prev => [...prev, userMessage]);
  setQuestion("");

  const botMessagePlaceholder = {
    type: "bot",
    data: {
      answer: "",
      key_points: [],
      sources: []
    },
    timestamp: new Date().toISOString()
  };

  setMessages(prev => [...prev, botMessagePlaceholder]);

  try {
    setLoading(true);

    const token = localStorage.getItem("token");
    const baseUrl = import.meta.env.VITE_API_URL || "/api";
    const response = await fetch(`${baseUrl}/documents/query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "Authorization": `Bearer ${token}` } : {})
      },
      body: JSON.stringify({
        question,
        docId: selectedDocumentId,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        const cleaned = line.trim();
        if (!cleaned.startsWith("data:")) continue;

        try {
          const jsonStr = cleaned.slice(5).trim();
          const parsed = JSON.parse(jsonStr);

          if (parsed.error) {
            throw new Error(parsed.error);
          }

          if (parsed.type === "meta") {
            setMessages(prev => {
              const updated = [...prev];
              const targetIdx = updated.length - 1;
              if (updated[targetIdx]) {
                const targetMsg = updated[targetIdx];
                updated[targetIdx] = {
                  ...targetMsg,
                  data: {
                    ...targetMsg.data,
                    sources: parsed.sources !== undefined ? parsed.sources : targetMsg.data.sources,
                    key_points: parsed.key_points !== undefined ? parsed.key_points : targetMsg.data.key_points
                  }
                };
              }
              return updated;
            });
          } else if (parsed.type === "content") {
            setMessages(prev => {
              const updated = [...prev];
              const targetIdx = updated.length - 1;
              if (updated[targetIdx]) {
                const targetMsg = updated[targetIdx];
                updated[targetIdx] = {
                  ...targetMsg,
                  data: {
                    ...targetMsg.data,
                    answer: targetMsg.data.answer + parsed.content
                  }
                };
              }
              return updated;
            });
          }
        } catch (e) {
          console.error("Error parsing stream chunk:", e);
        }
      }
    }

  } catch (error) {
    console.error("Query streaming failed:", error);
    setMessages(prev => {
      const updated = [...prev];
      const targetIdx = updated.length - 1;
      if (updated[targetIdx]) {
        updated[targetIdx].data.answer = "Sorry, I couldn't process your request. Please ensure the backend and AI servers are running.";
      }
      return updated;
    });
  } finally {
    setLoading(false);
  }
};

  const clearChat = () => {
    if (window.confirm("Clear chat history for this document?")) {
      setMessages([]);
      setChatHistory(prev => {
        const newHistory = { ...prev };
        delete newHistory[selectedDocumentId];
        return newHistory;
      });
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      askQuestion();
    }
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const copyToClipboard = async (text, messageId) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMessageId(messageId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#090d16] overflow-hidden relative">
      {/* Floating Clear Thread Button (Top Right) */}
      {messages.length > 0 && (
        <button
          onClick={clearChat}
          className="absolute top-4 right-4 z-20 p-2 bg-[#0c1220]/80 hover:bg-gray-800 border border-gray-800/80 rounded-xl text-gray-400 hover:text-white transition-all shadow-lg backdrop-blur-sm"
          title="Clear Thread"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      )}

      {/* Messages Container - ChatGPT style */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto bg-gradient-to-b from-[#090d16] to-[#05070c] scroll-smooth relative pt-16"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 max-w-3xl mx-auto py-8">
            {/* Bot Icon */}
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-blue-500/30 mb-4 shadow-2xl">
              <Bot className="w-7 h-7 text-blue-400" />
            </div>

            {/* Hello Greeting */}
            <h1 className="text-3xl sm:text-4xl font-extrabold text-white mb-2 tracking-tight">
              Hello, <span className="bg-gradient-to-r from-blue-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">{userName}</span>
            </h1>
            <p className="text-sm text-gray-400 mb-8 max-w-md">
              {selectedDocumentId
                ? "What would you like to explore in your document today?"
                : "Select a document from the left sidebar to start asking questions."
              }
            </p>

            {/* Centered Input Box when no messages exist */}
            <div className="w-full mb-6">
              <div className="relative flex items-center bg-[#0c1220] border border-gray-800 rounded-2xl shadow-2xl focus-within:border-blue-500/60 transition-all p-1">
                <textarea
                  className="w-full bg-transparent border-0 rounded-2xl py-3.5 pl-4 pr-12 text-white placeholder-gray-500 focus:outline-none focus:ring-0 resize-none text-sm sm:text-base leading-relaxed"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={selectedDocumentId ? "Ask anything about your document..." : "Select a document from the sidebar to begin..."}
                  rows="1"
                  style={{ minHeight: "54px", maxHeight: "180px" }}
                  disabled={!selectedDocumentId || loading}
                />
                <button
                  onClick={askQuestion}
                  disabled={!question.trim() || !selectedDocumentId || loading}
                  className="absolute right-3 p-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-500 hover:to-indigo-500 disabled:opacity-20 disabled:cursor-not-allowed transition-all shadow-md"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[10px] text-gray-500 text-center mt-2.5">
                {selectedDocumentId ? "Enter to send • Shift + Enter for new line • Grounded context only" : "Select a document from the left sidebar"}
              </p>
            </div>

            {/* Suggested Prompt Buttons */}
            <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[
                "Summarize the key points of this document",
                "What are the main takeaways?",
                "Provide a short overview and conclusion",
                "List all major topics discussed"
              ].map((q, i) => (
                <button
                  key={i}
                  onClick={() => setQuestion(q)}
                  disabled={!selectedDocumentId}
                  className="p-3 text-xs sm:text-sm text-left bg-[#0c1220]/60 rounded-xl border border-gray-800/80 hover:border-blue-500/40 hover:bg-[#0c1220] transition-all text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-between group"
                >
                  <span className="truncate pr-2">{q}</span>
                  <Sparkles className="w-3.5 h-3.5 text-blue-400/60 group-hover:text-blue-400 flex-shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="w-full space-y-6 py-6">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex w-full ${m.type === "user" ? "justify-end" : "justify-start"} px-4 sm:px-6 lg:px-8`}
              >
                <div className={`flex gap-4 max-w-2xl ${m.type === "user" ? "flex-row-reverse" : "flex-row"}`}>
                  {/* Icon / Avatar */}
                  <div className="flex-shrink-0">
                    {m.type === "bot" ? (
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/20 shadow-inner">
                        <Bot className="w-4 h-4 text-emerald-400" />
                      </div>
                    ) : (
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-blue-600/20 border border-blue-500/30 text-blue-400 shadow-inner">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>

                  {/* Content Area inside Bubble */}
                  <div className="min-w-0 flex flex-col">
                    <div className={`flex items-center gap-2 mb-1.5 ${m.type === "user" ? "justify-end" : "justify-start"}`}>
                      <span className="text-[10px] text-gray-500 font-mono">{formatTime(m.timestamp)}</span>
                    </div>

                    <div className={`p-4 rounded-2xl text-sm sm:text-base leading-relaxed break-words shadow-lg ${
                      m.type === "user"
                        ? "bg-gradient-to-br from-blue-600 to-indigo-600 text-white rounded-tr-none"
                        : "bg-[#0c1220]/80 border border-gray-800/80 text-gray-200 rounded-tl-none"
                    }`}>
                      {m.type === "user" ? (
                        <p className="whitespace-pre-wrap">{m.text}</p>
                      ) : (
                        <div className="space-y-4">
                          {/* Main Text / Thinking state */}
                          <div className="relative group">
                            {!m.data?.answer ? (
                              <div className="flex items-center gap-2 text-xs text-gray-400 py-1">
                                <div className="flex space-x-1">
                                  <div className="h-1.5 w-1.5 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                  <div className="h-1.5 w-1.5 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                  <div className="h-1.5 w-1.5 bg-emerald-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                                </div>
                                <span className="font-medium text-emerald-400/90">Searching document & thinking...</span>
                              </div>
                            ) : (
                              <div className="flex items-start justify-between gap-4">
                                <p className="flex-1 whitespace-pre-wrap text-sm sm:text-base leading-relaxed text-gray-200">{m.data.answer}</p>
                                <button
                                  onClick={() => copyToClipboard(m.data.answer, i)}
                                  className="flex-shrink-0 p-1 text-gray-500 hover:text-gray-300 rounded transition-all opacity-0 group-hover:opacity-100"
                                  title="Copy response"
                                >
                                  {copiedMessageId === i ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Key Points */}
                          {m.data?.key_points && m.data.key_points.length > 0 && (
                            <div className="pt-3 border-t border-gray-800/60">
                              <div className="flex items-center gap-1.5 mb-2">
                                <Lightbulb className="w-3.5 h-3.5 text-yellow-400" />
                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Key Points</span>
                              </div>
                              <ul className="space-y-1.5 pl-1">
                                {m.data.key_points.map((point, idx) => (
                                  <li key={idx} className="flex gap-2 text-xs sm:text-sm text-gray-300">
                                    <span className="text-blue-400">•</span>
                                    <span>{point}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Sources */}
                          {m.data?.sources && m.data.sources.length > 0 && (
                            <div className="pt-3 border-t border-gray-800/60">
                              <details className="group/source">
                                <summary className="flex items-center justify-between cursor-pointer list-none text-[10px] font-bold uppercase tracking-wider text-gray-400 hover:text-gray-200">
                                  <div className="flex items-center gap-1.5">
                                    <FileText className="w-3.5 h-3.5 text-purple-400" />
                                    <span>Sources ({m.data.sources.length})</span>
                                  </div>
                                  <ChevronDown className="w-3 h-3 transition-transform group-open/source:rotate-180" />
                                </summary>
                                <div className="mt-2 space-y-1.5">
                                  {m.data.sources.map((source, idx) => (
                                    <div
                                      key={idx}
                                      className="p-2 bg-[#05070c]/50 rounded-lg border border-gray-900 text-[11px] text-gray-400 leading-relaxed"
                                    >
                                      {source}
                                    </div>
                                  ))}
                                </div>
                              </details>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area - Rendered at bottom only when conversation has started */}
      {messages.length > 0 && (
        <div className="flex-shrink-0 border-t border-gray-800/60 bg-gradient-to-t from-[#05070c] to-[#090d16] p-4 sm:p-6">
          <div className="max-w-3xl mx-auto w-full relative">
            <div className="relative flex items-center bg-[#0c1220]/80 border border-gray-800 rounded-2xl shadow-xl focus-within:border-blue-500/50 transition-all">
              <textarea
                className="w-full bg-transparent border-0 rounded-2xl py-4 pl-4 pr-12 text-white placeholder-gray-500 focus:outline-none focus:ring-0 resize-none text-sm sm:text-base leading-relaxed"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={selectedDocumentId ? "Ask a question about your document..." : "Select a document in the sidebar to start..."}
                rows="1"
                style={{ minHeight: "56px", maxHeight: "200px" }}
                disabled={!selectedDocumentId || loading}
              />
              <button
                onClick={askQuestion}
                disabled={!question.trim() || !selectedDocumentId || loading}
                className="absolute right-3 p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
              >
                <Send className="w-4.5 h-4.5" />
              </button>
            </div>
            <p className="text-[10px] text-gray-500 text-center mt-2.5">
              {selectedDocumentId ? "Enter to send • Shift + Enter for new line • Grounded context only" : "Select a document from the left sidebar"}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}