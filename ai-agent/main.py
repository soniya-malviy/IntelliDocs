import os
import json
import asyncio
from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import faiss
import pickle
from dotenv import load_dotenv

from embeddings import get_embedding, rerank
from index_documents import index_pdf
from query_rag import answer_question, retrieve_chunks, grounded_answer, extract_key_points, client, MODEL_NAME

app = FastAPI()

class IndexRequest(BaseModel):
    file_path: str
    doc_id: str

class QueryRequest(BaseModel):
    question: str
    doc_id: str

@app.post("/index")
async def api_index(req: IndexRequest):
    try:
        index_pdf(req.file_path, req.doc_id)
        return {"status": "success", "message": "INDEXING_SUCCESS"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/query")
async def api_query(req: QueryRequest):
    try:
        # We need a generator for StreamingResponse
        async def event_generator():
            try:
                question = req.question
                doc_id = req.doc_id
                
                # 1. Retrieve chunks
                try:
                    chunks = retrieve_chunks(question, doc_id)
                    context = "\n".join(chunks)
                except FileNotFoundError:
                    yield f"data: {json.dumps({'error': 'VECTOR_STORE_MISSING'})}\n\n"
                    return

                # Send initial metadata about sources
                yield f"data: {json.dumps({'type': 'meta', 'sources': chunks})}\n\n"
                
                # 2. Get Grounded Answer
                raw_answer = grounded_answer(question, context)
                if raw_answer.lower().startswith("answer not found"):
                    yield f"data: {json.dumps({'type': 'content', 'content': raw_answer})}\n\n"
                    yield f"data: {json.dumps({'type': 'done'})}\n\n"
                    return
                
                # 3. Extract facts
                key_points = extract_key_points(raw_answer)
                yield f"data: {json.dumps({'type': 'meta', 'key_points': key_points})}\n\n"
                
                # 4. Refine Answer Stream
                system_prompt = (
                    "You are an expert technical writer. "
                    "Rewrite answers clearly and professionally using only given facts."
                )
                facts = "\n".join([f"- {p}" for p in key_points])
                user_prompt = f"Question:\n{question}\n\nFacts:\n{facts}\n\nWrite a clean, well-structured final answer.\nDo NOT add new information."

                response = client.chat.completions.create(
                    model=MODEL_NAME,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    temperature=0.2,
                    stream=True,
                )
                
                for chunk in response:
                    content = chunk.choices[0].delta.content
                    if content:
                        # Send each chunk of the refined answer
                        yield f"data: {json.dumps({'type': 'content', 'content': content})}\n\n"
                        await asyncio.sleep(0.01) # Small sleep to yield to event loop
                
                yield f"data: {json.dumps({'type': 'done'})}\n\n"
            except Exception as e:
                yield f"data: {json.dumps({'error': str(e)})}\n\n"

        return StreamingResponse(event_generator(), media_type="text/event-stream")

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
