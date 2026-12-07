CREATE TABLE IF NOT EXISTS portfolio_items (
  id SERIAL PRIMARY KEY,
  category VARCHAR(30) NOT NULL CHECK (category IN ('diploma', 'certificate', 'project', 'photo')),
  title VARCHAR(180) NOT NULL,
  subtitle VARCHAR(180),
  url_or_data TEXT NOT NULL,
  file_name VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
