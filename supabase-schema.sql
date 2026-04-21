-- =============================================
-- SECOND BRAIN — Supabase Schema
-- Run this in Supabase SQL Editor
-- =============================================

-- Enable pgvector (for future semantic search)
CREATE EXTENSION IF NOT EXISTS vector;

-- Main table
CREATE TABLE IF NOT EXISTS brain_items (
  id           UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  type         TEXT        NOT NULL DEFAULT 'link'
                           CHECK (type IN ('link','note','image','youtube','instagram')),
  url          TEXT,
  title        TEXT        NOT NULL,
  summary      TEXT,
  image        TEXT,
  tags         TEXT[]      DEFAULT '{}',
  raw_content  TEXT,
  embedding    vector(1536),          -- reserved for semantic search
  created_at   TIMESTAMPTZ DEFAULT now(),
  updated_at   TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_brain_created
  ON brain_items(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_brain_tags
  ON brain_items USING GIN(tags);

CREATE INDEX IF NOT EXISTS idx_brain_type
  ON brain_items(type);

CREATE INDEX IF NOT EXISTS idx_brain_fts
  ON brain_items
  USING GIN(
    to_tsvector('english',
      coalesce(title,'') || ' ' ||
      coalesce(summary,'') || ' ' ||
      coalesce(raw_content,'') || ' ' ||
      array_to_string(tags,' ')
    )
  );

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER brain_items_updated_at
  BEFORE UPDATE ON brain_items
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- OPTIONAL: Semantic search function (enable after adding embeddings)
-- CREATE OR REPLACE FUNCTION match_items(
--   query_embedding vector(1536),
--   match_threshold float DEFAULT 0.7,
--   match_count int DEFAULT 20
-- )
-- RETURNS TABLE (
--   id uuid, title text, summary text, tags text[],
--   type text, url text, image text, created_at timestamptz,
--   similarity float
-- )
-- LANGUAGE sql STABLE AS $$
--   SELECT id, title, summary, tags, type, url, image, created_at,
--     1 - (embedding <=> query_embedding) AS similarity
--   FROM brain_items
--   WHERE 1 - (embedding <=> query_embedding) > match_threshold
--   ORDER BY embedding <=> query_embedding
--   LIMIT match_count;
-- $$;
