import fitz  

def load_pdf_text(file_path: str) -> str:
    """
    Extract text from a PDF using PyMuPDF.
    Preserves reading order for multi-column layouts better than PyPDF.
    """
    text = ""
    with fitz.open(file_path) as doc:
        for page in doc:
            
            page_text = page.get_text("text")
            text += page_text + "\n"
    return text