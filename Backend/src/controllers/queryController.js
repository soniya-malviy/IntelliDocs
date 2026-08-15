import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = path.resolve(__dirname, '../../../');

// Helper function to ensure CORS headers are set before sending response
const setCorsHeaders = (req, res) => {
  const origin = req.headers.origin;
  if (origin) {
    res.header("Access-Control-Allow-Origin", origin);
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS, PATCH");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, Accept, Origin");
    res.header("Access-Control-Allow-Credentials", "true");
  }
};

export const queryDocument = async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        message: "Authentication required",
        error: "User not authenticated",
      });
    }

    const { question, docId } = req.body;

    if (!question || !docId) {
      return res.status(400).json({
        message: "Question and document ID are required"
      });
    }

    console.log('\n========================================');
    console.log('🔍 QUERY REQUEST RECEIVED (FastAPI proxy)');
    console.log('========================================');
    console.log('📝 Question:', question);
    console.log('📚 Document ID:', docId);
    console.log('========================================\n');

    setCorsHeaders(req, res);

    try {
      const response = await fetch('http://127.0.0.1:8000/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, doc_id: docId })
      });

      if (!response.ok) {
        throw new Error(`FastAPI returned status ${response.status}`);
      }

      // Set headers for SSE streaming
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');

      // Node 18 fetch returns a web stream (ReadableStream)
      // Pipe it to the Express response using a reader
      const reader = response.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(value);
        }
      } finally {
        reader.releaseLock();
      }
      res.end();
      
    } catch (err) {
      console.error('FastAPI fetch error:', err);
      // Only set status if headers haven't been sent yet
      if (!res.headersSent) {
        res.status(500).json({
          message: "Error processing your question with AI service",
          error: err.message
        });
      } else {
        res.end();
      }
    }

  } catch (error) {
    console.error('Query error:', error);
    if (!res.headersSent) {
      res.status(500).json({
        message: "Internal server error",
        error: error.message
      });
    } else {
      res.end();
    }
  }
};