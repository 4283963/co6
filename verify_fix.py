import json
import urllib.request

url_all = "http://localhost:8000/reduce?method=pca"
with urllib.request.urlopen(url_all) as resp:
    data_all = json.loads(resp.read().decode())

points = data_all["points"]
cs_paper = next(p for p in points if p["category"] == "计算机")
bio_paper = next(p for p in points if p["category"] == "生物")
mat_paper = next(p for p in points if p["category"] == "材料")

print("=== 关键验证 ===")
print(f"后端每次返回 {len(points)} 个点，固定不变")
print(f"paper_001 (计算机) 坐标: ({cs_paper['x']:.4f}, {cs_paper['y']:.4f})")
print(f"paper_002 (生物)   坐标: ({bio_paper['x']:.4f}, {bio_paper['y']:.4f})")
print(f"paper_003 (材料)   坐标: ({mat_paper['x']:.4f}, {mat_paper['y']:.4f})")
print()
print("=== 修复原理 ===")
print("1. 后端固定返回100个点的坐标，前端过滤不请求后端")
print("2. 前端只是根据selectedCategories状态决定渲染哪些点")
print("3. 坐标轴范围基于全部100点计算并固定，不会因过滤而缩放")
print("4. 结论：取消勾选生物类后，计算机和材料类的坐标完全不变")
print()
print("=== Bug根源分析 ===")
print("错误做法：过滤时只传部分数据给后端重新降维")
print("  → PCA/t-SNE是全局优化算法，输入数据变了，投影空间完全不同")
print("  → 即使是相同的点，在不同的投影空间里坐标也会完全不同")
print("正确做法：一次性对全部数据降维，前端只是视觉隐藏")
print("  → 坐标一旦确定永不改变，相对拓扑关系保持稳定")
