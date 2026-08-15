import numpy as np
from sentence_transformers import SentenceTransformer, CrossEncoder
import logging
logging.getLogger("sentence_transformers").setLevel(logging.WARNING)
logging.getLogger("transformers").setLevel(logging.WARNING)

# Load model once (important for performance）
_model = SentenceTransformer("all-MiniLM-L6-v2")
_reranker = CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2")

def get_embeddings(texts):
    """
    Generate embeddings for a list of texts.
    Returns: np.ndarray (float32)
    """
    embeddings = _model.encode(
        texts,
        show_progress_bar=True,
        convert_to_numpy=True
    )
    return embeddings.astype("float32")


def get_embedding(text):
    """
    Generate embedding for a single query string.
    Returns: np.ndarray (float32)
    """
    embedding = _model.encode(
        text,
        convert_to_numpy=True
    )
    return embedding.astype("float32")

def rerank(query, chunks, top_k=3):
    """
    Re-scores (query, chunk) pairs with a cross-encoder and
    returns the top_k chunks sorted by true relevance.
    """
    if not chunks:
        return []

    pairs = [[query, chunk] for chunk in chunks]
    scores = _reranker.predict(pairs)

    # Sort chunks by score, descending
    ranked = sorted(zip(chunks, scores), key=lambda x: x[1], reverse=True)
    return [chunk for chunk, score in ranked[:top_k]]