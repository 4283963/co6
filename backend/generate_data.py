import numpy as np
import pandas as pd
import os

np.random.seed(42)

CATEGORIES = ["计算机", "生物", "材料"]
NUM_PAPERS = 100
VECTOR_DIM = 128

data = []
for i in range(NUM_PAPERS):
    category = CATEGORIES[i % len(CATEGORIES)]
    if category == "计算机":
        mean = np.random.normal(1.0, 0.5, VECTOR_DIM)
    elif category == "生物":
        mean = np.random.normal(-1.0, 0.5, VECTOR_DIM)
    else:
        mean = np.random.normal(0.0, 0.5, VECTOR_DIM)
    
    vector = np.random.multivariate_normal(mean, np.eye(VECTOR_DIM) * 0.3)
    vector = np.clip(vector, -3, 3)
    
    paper_id = f"paper_{i+1:03d}"
    title = f"{category}领域研究论文 #{i+1}"
    
    row = {"paper_id": paper_id, "title": title, "category": category}
    for j in range(VECTOR_DIM):
        row[f"feat_{j:03d}"] = round(vector[j], 6)
    
    data.append(row)

df = pd.DataFrame(data)

output_dir = os.path.dirname(os.path.abspath(__file__))
output_path = os.path.join(output_dir, "data", "papers_vectors.csv")
os.makedirs(os.path.dirname(output_path), exist_ok=True)

df.to_csv(output_path, index=False, encoding="utf-8-sig")
print(f"Data generated: {output_path}")
print(f"Shape: {df.shape}")
print(f"Categories distribution:\n{df['category'].value_counts()}")
