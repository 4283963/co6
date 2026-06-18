import { useState, useEffect, useRef } from 'react'
import ReactECharts from 'echarts-for-react'
import axios from 'axios'

const CATEGORY_COLORS = {
  '计算机': '#6366f1',
  '生物': '#10b981',
  '材料': '#f59e0b'
}

function App() {
  const [method, setMethod] = useState('pca')
  const [perplexity, setPerplexity] = useState(30)
  const [topK, setTopK] = useState(15)
  const [showEdges, setShowEdges] = useState(true)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedCategories, setSelectedCategories] = useState([])
  const [hoveredPaperId, setHoveredPaperId] = useState(null)
  const chartRef = useRef(null)

  const fetchData = async () => {
    setLoading(true)
    try {
      const params = { method, top_k: topK }
      if (method === 'tsne') {
        params.perplexity = perplexity
      }
      const res = await axios.get('/api/reduce', { params })
      setData(res.data)
      setSelectedCategories(res.data.categories)
      setHoveredPaperId(null)
    } catch (err) {
      console.error('Fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const getChartOption = () => {
    if (!data) return {}

    const allX = data.points.map(p => p.x)
    const allY = data.points.map(p => p.y)
    const xMin = Math.min(...allX)
    const xMax = Math.max(...allX)
    const yMin = Math.min(...allY)
    const yMax = Math.max(...allY)
    const xPadding = (xMax - xMin) * 0.1
    const yPadding = (yMax - yMin) * 0.1

    const pointMap = {}
    data.points.forEach(p => {
      pointMap[p.paper_id] = p
    })

    const selectedCatSet = new Set(selectedCategories)

    const connectedPaperIds = new Set()
    if (hoveredPaperId && showEdges) {
      data.edges.forEach(edge => {
        if (edge.source === hoveredPaperId) {
          connectedPaperIds.add(edge.target)
        }
        if (edge.target === hoveredPaperId) {
          connectedPaperIds.add(edge.source)
        }
      })
      connectedPaperIds.add(hoveredPaperId)
    }

    const seriesMap = {}
    data.categories.forEach(cat => {
      seriesMap[cat] = []
    })

    data.points.forEach(p => {
      const isVisible = selectedCatSet.has(p.category)
      if (!isVisible) return

      let opacity = 0.85
      if (hoveredPaperId && showEdges) {
        if (connectedPaperIds.has(p.paper_id)) {
          opacity = 1.0
        } else {
          opacity = 0.2
        }
      }

      seriesMap[p.category].push({
        value: [p.x, p.y],
        paperId: p.paper_id,
        title: p.title,
        category: p.category,
        itemStyle: {
          opacity
        }
      })
    })

    const scatterSeries = data.categories.map(cat => ({
      name: cat,
      type: 'scatter',
      data: seriesMap[cat],
      symbolSize: 14,
      itemStyle: {
        color: CATEGORY_COLORS[cat] || '#6366f1'
      },
      emphasis: {
        itemStyle: {
          shadowBlur: 10,
          shadowColor: CATEGORY_COLORS[cat] || '#6366f1',
          opacity: 1
        }
      },
      z: 10
    }))

    const edgeSeries = []
    if (showEdges && data.edges && data.edges.length > 0) {
      const visiblePaperSet = new Set()
      data.points.forEach(p => {
        if (selectedCatSet.has(p.category)) {
          visiblePaperSet.add(p.paper_id)
        }
      })

      const lineData = []
      data.edges.forEach(edge => {
        if (!visiblePaperSet.has(edge.source) || !visiblePaperSet.has(edge.target)) {
          return
        }

        const source = pointMap[edge.source]
        const target = pointMap[edge.target]
        if (!source || !target) return

        let opacity = 0.25
        let lineWidth = 1
        if (hoveredPaperId) {
          const isConnected = (edge.source === hoveredPaperId || edge.target === hoveredPaperId)
          if (isConnected) {
            opacity = 0.9
            lineWidth = 2.5
          } else {
            opacity = 0.08
          }
        }

        const maxSim = Math.max(...data.edges.map(e => e.similarity))
        const normalizedSim = edge.similarity / maxSim
        const color = `rgba(148, 163, 184, ${opacity})`

        lineData.push({
          coords: [[source.x, source.y], [target.x, target.y]],
          source: edge.source,
          target: edge.target,
          similarity: edge.similarity,
          lineStyle: {
            color,
            width: lineWidth + normalizedSim * 1.5,
            opacity
          }
        })
      })

      if (lineData.length > 0) {
        edgeSeries.push({
          type: 'lines',
          coordinateSystem: 'cartesian2d',
          data: lineData,
          polyline: false,
          lineStyle: {
            type: 'solid',
            curveness: 0
          },
          emphasis: {
            lineStyle: {
              opacity: 1,
              width: 3
            }
          },
          tooltip: {
            formatter: (params) => {
              const d = params.data
              const s = pointMap[d.source]
              const t = pointMap[d.target]
              return `
                <div style="font-weight:600;margin-bottom:4px;">文献关联</div>
                <div>${s.title}</div>
                <div>↕</div>
                <div>${t.title}</div>
                <div style="margin-top:4px;color:#6366f1;">相似度: ${d.similarity.toFixed(4)}</div>
              `
            }
          },
          z: 5
        })
      }
    }

    const legendSelected = {}
    data.categories.forEach(cat => {
      legendSelected[cat] = selectedCategories.includes(cat)
    })

    return {
      backgroundColor: 'transparent',
      animation: false,
      title: {
        text: `${data.method.toUpperCase()} 降维可视化`,
        left: 'center',
        top: 10,
        textStyle: {
          color: '#f1f5f9',
          fontSize: 18,
          fontWeight: 600
        }
      },
      tooltip: {
        trigger: 'item',
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        textStyle: { color: '#e2e8f0' },
        formatter: (params) => {
          if (params.seriesType === 'lines') {
            const d = params.data
            const s = pointMap[d.source]
            const t = pointMap[d.target]
            return `
              <div style="font-weight:600;margin-bottom:4px;">文献关联</div>
              <div>${s.title}</div>
              <div style="text-align:center;color:#94a3b8;">↕ 相似度</div>
              <div>${t.title}</div>
              <div style="margin-top:6px;color:#6366f1;font-weight:600;">${d.similarity.toFixed(4)}</div>
            `
          }
          const d = params.data
          return `
            <div style="font-weight:600;margin-bottom:4px;">${d.title}</div>
            <div>ID: ${d.paperId}</div>
            <div>学科: ${d.category}</div>
            <div>坐标: (${d.value[0].toFixed(3)}, ${d.value[1].toFixed(3)})</div>
          `
        }
      },
      legend: {
        data: data.categories,
        top: 45,
        textStyle: { color: '#cbd5e1' },
        itemWidth: 12,
        itemHeight: 12,
        selected: legendSelected,
        selectedMode: true
      },
      grid: {
        left: '5%',
        right: '5%',
        bottom: '8%',
        top: '18%',
        containLabel: true
      },
      xAxis: {
        name: 'X',
        nameTextStyle: { color: '#94a3b8' },
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8' },
        splitLine: { lineStyle: { color: '#1e293b' } },
        min: xMin - xPadding,
        max: xMax + xPadding,
        scale: false
      },
      yAxis: {
        name: 'Y',
        nameTextStyle: { color: '#94a3b8' },
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8' },
        splitLine: { lineStyle: { color: '#1e293b' } },
        min: yMin - yPadding,
        max: yMax + yPadding,
        scale: false
      },
      series: [...edgeSeries, ...scatterSeries]
    }
  }

  const categoryCounts = data ? data.points.reduce((acc, p) => {
    if (selectedCategories.includes(p.category)) {
      acc[p.category] = (acc[p.category] || 0) + 1
    }
    return acc
  }, {}) : {}

  return (
    <div className="app">
      <div className="header">
        <h1>科研文献高维特征拓扑演化可视化系统</h1>
        <p>100 篇文献 × 128 维特征向量 → 2 维拓扑空间投影</p>
      </div>

      <div className="controls">
        <div className="control-group">
          <label>降维算法:</label>
          <select
            className="select"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            <option value="pca">PCA（主成分分析）</option>
            <option value="tsne">t-SNE（t分布随机邻域嵌入）</option>
          </select>
        </div>

        {method === 'tsne' && (
          <div className="control-group">
            <label>Perplexity:</label>
            <select
              className="select"
              value={perplexity}
              onChange={(e) => setPerplexity(Number(e.target.value))}
            >
              {[5, 10, 20, 30, 40, 50].map(v => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        )}

        <button
          className="button primary"
          onClick={fetchData}
          disabled={loading}
        >
          {loading ? '加载中...' : '重新计算'}
        </button>

        <div className="control-group">
          <label>学科过滤:</label>
          {data && data.categories.map(cat => (
            <label key={cat} className="checkbox-label">
              <input
                type="checkbox"
                checked={selectedCategories.includes(cat)}
                onChange={(e) => {
                  if (e.target.checked) {
                    setSelectedCategories([...selectedCategories, cat])
                  } else {
                    setSelectedCategories(selectedCategories.filter(c => c !== cat))
                  }
                }}
                className="checkbox"
              />
              <span style={{ color: CATEGORY_COLORS[cat] }}>{cat}</span>
            </label>
          ))}
        </div>

        <div className="control-group">
          <label>关联边数:</label>
          <select
            className="select"
            value={topK}
            onChange={(e) => setTopK(Number(e.target.value))}
          >
            {[5, 10, 15, 20, 30, 50].map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={showEdges}
              onChange={(e) => setShowEdges(e.target.checked)}
              className="checkbox"
            />
            <span>显示关联线</span>
          </label>
        </div>
      </div>

      <div className="chart-container">
        {loading ? (
          <div className="loading">正在计算降维投影，请稍候...</div>
        ) : (
          <ReactECharts
            ref={chartRef}
            option={getChartOption()}
            style={{ height: '580px', width: '100%' }}
            notMerge={true}
            onEvents={{
              legendselectchanged: (params) => {
                const selected = Object.entries(params.selected)
                  .filter(([_, isSelected]) => isSelected)
                  .map(([name]) => name)
                setSelectedCategories(selected)
              },
              mouseover: (params) => {
                if (params.seriesType === 'scatter' && params.data) {
                  setHoveredPaperId(params.data.paperId)
                }
              },
              mouseout: () => {
                setHoveredPaperId(null)
              }
            }}
          />
        )}
      </div>

      {data && (
        <div className="stats">
          <div className="stat-card">
            <div className="label">文献总数</div>
            <div className="value">{Object.values(categoryCounts).reduce((a, b) => a + b, 0)} / {data.points.length}</div>
          </div>
          {Object.entries(categoryCounts).map(([cat, count]) => (
            <div className="stat-card" key={cat}>
              <div className="label">{cat}</div>
              <div className="value" style={{ color: CATEGORY_COLORS[cat] }}>{count}</div>
            </div>
          ))}
          <div className="stat-card">
            <div className="label">当前算法</div>
            <div className="value">{method.toUpperCase()}</div>
          </div>
          {showEdges && (
            <div className="stat-card">
              <div className="label">关联边数</div>
              <div className="value">{data.edges?.length || 0}</div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default App
