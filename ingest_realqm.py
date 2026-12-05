import os
import time
from google import genai

# Initialize client (automatically reads GEMINI_API_KEY from environment)
client = genai.Client()

STORE_DISPLAY_NAME = "realqm-knowledge-store"

# Exact filenames in your docs/ folder + epistemic tier tags
CORPUS = [
    {
        "path": "docs/Full manuscript.pdf",
        "title": "An Introduction to RealQM (2026)",
        "tier": "core",
    },
    {
        "path": "docs/Tractatus Logico-Logicus v3-5.pdf",
        "title": "Tractatus Logico-Logicus (2026)",
        "tier": "core",
    },
    {
        "path": "docs/The Geometry of Matter and Meaning.pdf",
        "title": "The Geometry of Matter and Meaning (2026)",
        "tier": "core",
    },
    {
        "path": "docs/The Anatomy of a Category Error v3.pdf",
        "title": "Bell's Theorem and Contextual Local Realism (v3.2, 2026)",
        "tier": "core",
    },
    {
        "path": "docs/Occamv5.pdf",
        "title": "An Antiforce to Explain Dark Matter? (2023/2024)",
        "tier": "speculative",
    },
]


def get_or_create_store(display_name: str):
    for store in client.file_search_stores.list():
        if store.display_name == display_name:
            print(f"Found existing File Search Store: {store.name}")
            return store

    print(f"Creating new File Search Store '{display_name}'...")
    store = client.file_search_stores.create(
        config={
            "display_name": display_name,
            "embedding_model": "models/gemini-embedding-2",
        }
    )
    print(f"Created Store ID: {store.name}")
    return store


def ingest_corpus(store_name: str):
    # Check already-uploaded documents so re-running never creates duplicates
    existing_titles = {
        doc.display_name
        for doc in client.file_search_stores.documents.list(parent=store_name)
    }

    for doc in CORPUS:
        if doc["title"] in existing_titles:
            print(f"[SKIP] Already indexed: {doc['title']}")
            continue

        if not os.path.exists(doc["path"]):
            print(f"[ERROR] File not found: {doc['path']}")
            continue

        print(f"Uploading & indexing: {doc['title']} (tier={doc['tier']})...")
        operation = client.file_search_stores.upload_to_file_search_store(
            file=doc["path"],
            file_search_store_name=store_name,
            config={
                "display_name": doc["title"],
                "custom_metadata": [
                    {"key": "epistemic_tier", "string_value": doc["tier"]},
                    {"key": "author", "string_value": "Jean Louis Van Belle"},
                ],
            },
        )

        # Wait for chunking and embedding to finish
        while not operation.done:
            time.sleep(3)
            operation = client.operations.get(operation)

        print(f"  -> Indexed successfully.")


if __name__ == "__main__":
    store = get_or_create_store(STORE_DISPLAY_NAME)
    ingest_corpus(store.name)
    print("\n--- DONE ---")
    print(f"Save this Store ID for Milestone 2: {store.name}")