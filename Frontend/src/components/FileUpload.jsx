// FileUpload.jsx - Enhanced with PDF Preview & Drag-and-Drop UI
import React, { useState, useEffect } from "react";
import { Upload, Loader2, FileText, Eye, EyeOff, X, CheckCircle2 } from "lucide-react";
import api from "../api/axios";
import { useToast } from "../context/ToastContext";

export default function FileUpload({ onUploadSuccess }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [showPreview, setShowPreview] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const { success, error } = useToast();

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (selectedFile) => {
    if (!selectedFile) return;

    if (selectedFile.type !== "application/pdf") {
      error("Only PDF files are supported");
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setFile(selectedFile);
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    setShowPreview(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const clearSelectedFile = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setFile(null);
    setPreviewUrl(null);
    const inputEl = document.getElementById("file-upload");
    if (inputEl) inputEl.value = "";
  };

  const uploadFile = async () => {
    if (!file) return;

    const token = localStorage.getItem("token");
    if (!token) {
      error("Please login to upload documents");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      setLoading(true);
      const res = await api.post("/documents/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 60000,
      });

      if (res.data && res.data.document && res.data.document._id) {
        onUploadSuccess(res.data.document._id);
        clearSelectedFile();

        if (res.data.document.status === "processing") {
          success("Document uploaded successfully! Processing in background.", {
            duration: 6000
          });
        } else {
          success("Document uploaded successfully!");
        }
      } else {
        throw new Error("Invalid response format from server");
      }
    } catch (err) {
      if (err.response?.status !== 401) {
        console.error("UPLOAD ERROR:", err);
        let errorMessage = "Failed to upload document. Please try again.";
        if (err.code === "ECONNABORTED" || err.message?.includes("timeout")) {
          errorMessage = "Upload timeout. The file might be too large or the server is taking too long.";
        } else if (err.response?.data?.message) {
          errorMessage = err.response.data.message;
        } else if (err.message) {
          errorMessage = err.message;
        }
        error(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="bg-[#0c1220] rounded-2xl p-6 sm:p-8 border border-gray-800/40 shadow-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-gray-800/40">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-600/10 border border-blue-500/20 rounded-xl">
            <Upload className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Upload Document</h2>
            <p className="text-xs text-gray-400">Add PDF documents to your private AI vector index</p>
          </div>
        </div>
      </div>

      {/* Drag and Drop Zone */}
      {!file && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-2xl p-8 sm:p-12 text-center transition-all ${
            isDragging
              ? "border-blue-500 bg-blue-600/10 scale-[0.99]"
              : "border-gray-800 hover:border-gray-700 bg-[#090d16]/50"
          }`}
        >
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => handleFileChange(e.target.files[0])}
            className="hidden"
            id="file-upload"
          />
          <label htmlFor="file-upload" className="cursor-pointer flex flex-col items-center">
            <div className="w-16 h-16 rounded-2xl bg-gray-800/80 border border-gray-700/60 flex items-center justify-center mb-4 shadow-inner">
              <FileText className="w-8 h-8 text-blue-400" />
            </div>
            <h3 className="text-base font-semibold text-white mb-1">
              Drag & drop your PDF file here
            </h3>
            <p className="text-xs text-gray-400 mb-4">or click to browse from your computer</p>
            <span className="px-4 py-2 bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 border border-blue-500/30 text-xs font-semibold rounded-xl transition-all">
              Browse Files
            </span>
          </label>
        </div>
      )}

      {/* File Selected & Preview Container */}
      {file && (
        <div className="space-y-4 animate-in fade-in duration-300">
          {/* File Card Header */}
          <div className="p-4 bg-[#090d16] rounded-xl border border-gray-800 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl flex-shrink-0">
                <FileText className="w-6 h-6 text-blue-400" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-semibold text-white truncate">{file.name}</h4>
                <p className="text-xs text-gray-400">
                  {formatFileSize(file.size)} • PDF Document
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPreview(!showPreview)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-750 text-gray-300 hover:text-white rounded-lg text-xs transition-all border border-gray-700"
              >
                {showPreview ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide Preview</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-blue-400" />
                    <span>Preview</span>
                  </>
                )}
              </button>
              <button
                onClick={clearSelectedFile}
                className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-red-950/30 rounded-lg transition-colors"
                title="Remove file"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* PDF Preview Frame */}
          {showPreview && previewUrl && (
            <div className="rounded-xl overflow-hidden border border-gray-800 bg-gray-950 shadow-2xl relative">
              <div className="px-4 py-2 bg-gray-900 border-b border-gray-800 flex items-center justify-between text-xs text-gray-400">
                <span>Document Preview</span>
                <span className="font-mono text-[10px] text-gray-500">Local Object Stream</span>
              </div>
              <iframe
                src={previewUrl}
                title="PDF Preview"
                className="w-full h-96 border-0 bg-white/5"
              />
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={clearSelectedFile}
              className="px-4 py-2.5 text-xs font-semibold text-gray-400 hover:text-white hover:bg-gray-800 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              onClick={uploadFile}
              disabled={loading}
              className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg flex items-center gap-2 text-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing & Uploading...</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Confirm & Upload</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Upload Guidelines */}
      <div className="p-4 bg-[#090d16]/40 rounded-xl border border-gray-800/40 text-xs text-gray-400 space-y-1.5">
        <h4 className="font-semibold text-gray-300 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Upload Guidelines</span>
        </h4>
        <p>• Only PDF documents up to 10MB are supported.</p>
        <p>• Once uploaded, the AI will chunk, embed, and store vector indexes automatically.</p>
      </div>
    </div>
  );
}