# 带电粒子在磁场中的运动 · 探究版

把磁场加倍，粒子绕一圈的时间会怎样变？再把初速率减半，轨道同样缩小了一半，时间也会变吗？

[在线实验](https://shuyaya401.github.io/charged-particle-lab/) · [下载离线单页](https://github.com/shuyaya401/charged-particle-lab/releases/download/v1.0.0/charged-particle-lab.html) · [物理计算源码](src/physics.js) · [数值验证](tests/physics.py)

下载 HTML 后直接用浏览器打开。页面内含公式和绘图代码，无需安装软件包、启动服务器或连接网络。

![螺旋运动实测截图，青色速度箭头和橙色磁力箭头随粒子运动，下方同步显示正面、侧面投影和速度分解](docs/helix.png)

## 用同一只钟做两次实验

选「双粒子对照」，保持垂直入射。每次先选对照条件，再点「A 转一周」，观察粒子 A 刚好回到起点时，B 在哪里。

| 只改变粒子 B 的一项条件 | B 的半径相对 A | B 的周期相对 A | A 走一周时 B 走了多少 |
| --- | --- | --- | --- |
| 速率减半 | ½ | 1 | 一周 |
| 磁场加倍 | ½ | ½ | 两周 |
| 质量加倍 | 2 | 2 | 半周 |
| 电荷反号 | 1 | 1 | 反向一周 |

两次实验可以画出同样大小的圆，却用掉不同的时间。速率对照对齐圆心，其余三组对齐发射点。两条轨迹来自独立试验，粒子间没有相互作用。

试试「螺旋运动」。在粒子运动时点「看直角」，时间暂停，镜头转到正对速度和磁力所在平面的方向。再切到「正面」和「侧面」，看粒子转过一整圈后沿磁场走了多远。

## 模型与读图

使用非相对论力学，磁场静止且空间均匀。无电场，忽略重力、辐射和碰撞。每次改参数都会按新的初始条件重算轨迹。程序用解析式求任意时刻的位置和速度，播放帧率只影响显示。

$$
\mathbf F=q\,\mathbf v\times\mathbf B,\qquad
\mathbf F\cdot\mathbf v=0
$$

令 $B=|\mathbf B|$，入射角 $\theta$ 为初速度与磁场的夹角。横向速率 $v_\perp=v\sin\theta$，沿场速度 $v_\parallel=v\cos\theta$。存在回旋时，

$$
r=\frac{mv_\perp}{|q|B},\qquad T=\frac{2\pi m}{|q|B},\qquad h=|v_\parallel|T.
$$

- 零场、平行或反平行入射时轨迹是直线，界面不显示绕圈周期。反转磁场会保留初速度方向，夹角相应变为 $180^\circ-\theta$。
- 主图箭头只指示方向，磁力大小读右侧数值。沿视线的向量用 ⊙ 和 ⊗ 区分朝向。改变参数前可「锁定比例」，主图和下方投影各自取景。
- 1× 播放时，现实的 1 秒对应模型的 100 ns。若运动看起来倒转，可降低倍率排除视觉混叠。

参考 [OpenStax University Physics Vol. 2 §11.3](https://openstax.org/books/university-physics-volume-2/pages/11-3-motion-of-a-charged-particle-in-a-magnetic-field) 和 [NIST CODATA 常量表](https://physics.nist.gov/cuu/pdf/wallet_2022.pdf)。

## 从源码复现

用 Node.js 在仓库根目录运行。生成的 `index.html` 可以单独拷走。公式用到的 SVG 已保存，普通构建无需下载依赖。

```sh
node src/lab/build.cjs
```

| 入口 | 用途 |
| --- | --- |
| [physics.js](src/physics.js) | 单粒子解析解、常量和单位换算 |
| [kinematics.js](src/lab/kinematics.js) | 双粒子共同计时、坐标变换和视角 |
| [view.js](src/lab/view.js) · [lab.js](src/lab/lab.js) | 画布绘制、交互和读数 |
| [lab.html](src/lab/lab.html) · [lab.css](src/lab/lab.css) | 页面模板和布局 |

要修改公式，先运行 `npm ci`，编辑 [formulas.cjs](src/formulas.cjs)，再运行 `npm run formulas` 和 `npm run build`。如只改公式外的源文件，直接重新构建即可。

### 独立复验

数值测试需要 Python 3.11+ 和 Node.js，建议在 Python 虚拟环境中运行。浏览器测试使用 Chrome 或 Chromium。Windows 会查找默认位置的 Chrome 或 Edge，其他系统可将环境变量 `CHROME` 指向浏览器可执行文件。

```sh
python -m pip install -r requirements.txt
python -B -X utf8 tests/physics.py
npm ci
npm test
```

- [数值](tests/physics.py) 用 SciPy DOP853 对运动方程独立积分。首版在 192 组发射、5,952 个采样点上，单个位置分量的最大绝对偏差约为 $2.67\times10^{-11}$ m。
- [浏览器](tests/browser.cjs) 检查 25 种视口、4 组双粒子实验、播放时间、方向、读数和离线加载。[布局](tests/layout.cjs) 在标准视角抽查 168,168 个轨迹位置。实测环境为 Windows 桌面 Chrome，窄屏测试使用模拟视口。

## 许可

本项目原创代码和说明按 [MIT](LICENSE) 许可发布。公式 SVG 由 [MathJax 3.2.2](https://www.npmjs.com/package/mathjax-full/v/3.2.2) 生成，使用其 TeX 字形路径，随仓库附上 [Apache License 2.0](docs/Apache-2.0.txt)。页面运行时无需加载 MathJax。
