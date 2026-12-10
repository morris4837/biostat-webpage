"""
ATELIER BIOSTATISTICA — Local Dual-Mode HTTP & Python Seaborn Server
Run locally:
    python server.py
Opens at: http://localhost:8000
(Note: The static frontend also works 100% standalone on GitHub Pages or via `python -m http.server 8000`!)
"""

import base64
import cgi
import io
import json
import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
import pandas as pd
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
REPORTS_DIR = os.path.join(ROOT_DIR, "saved_reports")
os.makedirs(REPORTS_DIR, exist_ok=True)
VAULT_FILE = os.path.join(REPORTS_DIR, "vault_archive.json")


def apply_matplotlib_config(cfg):
    sns.set_theme(style="white")
    frame = cfg.get("frameStyle", "loro")
    plot_bg = "#F2F2F2" if frame == "spss_box" else ("#FFFFFF" if frame == "seaborn_despine" else cfg.get("plotBgColor", "#FAF7F2"))
    plt.rcParams.update({
        "font.sans-serif": ["Microsoft JhengHei", "Arial", "DejaVu Sans"],
        "axes.unicode_minus": False,
        "figure.facecolor": cfg.get("bgColor", "#FFFFFF"),
        "axes.facecolor": plot_bg,
        "text.color": cfg.get("textColor", "#231F1D"),
        "axes.labelcolor": cfg.get("textColor", "#231F1D"),
        "xtick.color": cfg.get("textColor", "#231F1D"),
        "ytick.color": cfg.get("textColor", "#231F1D"),
        "axes.titlesize": float(cfg.get("titleSize", 16)),
        "axes.labelsize": float(cfg.get("labelSize", 12)),
        "xtick.labelsize": float(cfg.get("tickSize", 10.5)),
        "ytick.labelsize": float(cfg.get("tickSize", 10.5)),
        "legend.fontsize": float(cfg.get("legendSize", 10)),
    })


def render_seaborn_figure(spec, cfg):
    apply_matplotlib_config(cfg)
    colors = cfg.get("resolvedColors") or ["#8C5035", "#496050", "#B48461", "#3D5265", "#7D3232", "#7C6E63"]
    ctype = spec.get("type")
    lw = float(cfg.get("lineWidth", 2.0))
    ps = float(cfg.get("pointSize", 4.2))

    fig, ax = plt.subplots(figsize=(8.2, 5.1), dpi=300)

    if ctype == "boxplot":
        rows = []
        order = []
        for g in spec.get("groups", []):
            lbl = g["label"]
            order.append(lbl)
            for v in g["values"]:
                rows.append({"Group": lbl, "Value": float(v)})
        df = pd.DataFrame(rows)
        sns.boxplot(data=df, x="Group", y="Value", order=order, palette=colors[:len(order)], width=0.45, fliersize=0, boxprops=dict(alpha=0.35), ax=ax)
        sns.stripplot(data=df, x="Group", y="Value", order=order, palette=colors[:len(order)], size=ps * 1.15, jitter=0.16, alpha=0.72, ax=ax)
        if "refLine" in spec and spec["refLine"] is not None:
            ax.axhline(float(spec["refLine"]), color=colors[0], linestyle="--", linewidth=1.4)

    elif ctype == "mean_bar":
        groups = spec.get("groups", [])
        x = np.arange(len(groups))
        means = [g["mean"] for g in groups]
        ax.bar(x, means, width=0.48, color=colors[:len(groups)], alpha=0.82, edgecolor=colors[:len(groups)])
        for idx, g in enumerate(groups):
            if g.get("ciLow") is not None and g.get("ciHigh") is not None:
                ax.errorbar(idx, g["mean"], yerr=[[g["mean"] - g["ciLow"]], [g["ciHigh"] - g["mean"]]], fmt="none", ecolor="#231F1D", capsize=5, elinewidth=lw * 0.8)
        ax.set_xticks(x)
        ax.set_xticklabels([g["label"] for g in groups])

    elif ctype == "paired_slope":
        groups = spec.get("groups", [])
        raw_rows = spec.get("rows", [])
        xs = np.arange(len(groups))
        for r in raw_rows[:90]:
            ax.plot(xs, r, color=colors[1], alpha=0.22, linewidth=0.9)
        means = [g["mean"] for g in groups]
        ax.plot(xs, means, color=colors[0], linewidth=lw * 1.3, marker="o", markersize=ps * 1.5)
        ax.set_xticks(xs)
        ax.set_xticklabels([g["label"] for g in groups])

    elif ctype == "scatter_reg":
        pairs = np.array(spec.get("pairs", []), dtype=float)
        df = pd.DataFrame({"X": pairs[:, 0], "Y": pairs[:, 1]})
        sns.regplot(data=df, x="X", y="Y", ax=ax,
                    scatter_kws=dict(color=colors[0], s=ps * 10, alpha=0.75),
                    line_kws=dict(color=colors[1], linewidth=lw))

    elif ctype == "contingency_bar":
        r_names = spec["rows"]
        c_names = spec["cols"]
        mat = np.array(spec["matrix"], dtype=float)
        r_sums = np.maximum(1.0, np.array(spec["rowSums"], dtype=float))
        records = []
        for i, rn in enumerate(r_names):
            for j, cn in enumerate(c_names):
                records.append({"Row": rn, "Col": cn, "Pct": 100.0 * mat[i, j] / r_sums[i]})
        df = pd.DataFrame(records)
        sns.barplot(data=df, x="Row", y="Pct", hue="Col", palette=colors[:len(c_names)], ax=ax)
        ax.legend(title=cfg.get("legendTitle", ""), frameon=True)

    elif ctype == "km_survival":
        for idx, c in enumerate(spec.get("curves", [])):
            pts = c["points"]
            ts = [p["t"] for p in pts]
            ss = [p["s"] for p in pts]
            max_gt = max(r["t"] for r in c["raw"])
            if max_gt > ts[-1]:
                ts.append(max_gt)
                ss.append(ss[-1])
            med_s = f"{c['median']:.1f}" if c.get("median") is not None else "NR"
            ax.step(ts, ss, where="post", color=colors[idx], linewidth=lw, label=f"{c['group']} (Med={med_s})")
            ct = c.get("censorTicks", [])
            if ct:
                ax.scatter([p["t"] for p in ct], [p["s"] for p in ct], marker="+", s=ps * 11, color=colors[idx], linewidths=1.2)
        ax.set_ylim(0, 1.04)
        ax.legend(title=cfg.get("legendTitle", "Groups"), loc="upper left", bbox_to_anchor=(1.02, 1.0), frameon=True)

    elif ctype == "forest_hr":
        items = list(reversed(spec.get("items", [])))
        ys = np.arange(len(items))
        ax.axvline(spec.get("nullVal", 1.0), color="#231F1D", linestyle="--", linewidth=1.1)
        for idx, it in enumerate(items):
            col = colors[0] if (it.get("p") is not None and it["p"] < 0.05) else colors[1]
            ax.errorbar(it["est"], idx, xerr=[[it["est"] - it["ciLow"]], [it["ciHigh"] - it["est"]]],
                        fmt="s", color=col, ecolor=col, capsize=4, markersize=ps * 1.4, elinewidth=lw)
        ax.set_yticks(ys)
        ax.set_yticklabels([it["label"] for it in items])

    elif ctype == "corr_heatmap":
        rmat = np.array(spec["rMat"], dtype=float)
        lbls = spec["labels"]
        cmap = sns.diverging_palette(150, 20, as_cmap=True)
        sns.heatmap(rmat, xticklabels=lbls, yticklabels=lbls, annot=True, fmt=".2f", cmap=cmap, vmin=-1, vmax=1, ax=ax)

    elif ctype == "roc_curve":
        pts = spec["rocPoints"]
        ax.plot([0, 1], [0, 1], linestyle="--", color="#888888", linewidth=1.1)
        ax.plot([p["fpr"] for p in pts], [p["tpr"] for p in pts], color=colors[0], linewidth=lw * 1.15)
        ax.fill_between([p["fpr"] for p in pts], [p["tpr"] for p in pts], alpha=0.14, color=colors[0])
        bp = spec.get("bestPt")
        if bp:
            ax.scatter([bp["fpr"]], [bp["tpr"]], color=colors[1], s=ps * 14, zorder=5)

    elif ctype == "power_curve":
        pts = spec["curvePts"]
        ax.plot([p["n"] for p in pts], [p["power"] for p in pts], color=colors[0], linewidth=lw * 1.2)
        ax.axhline(spec["targetPower"], color=colors[1], linestyle="--", linewidth=1.2)
        ax.axvline(spec["reqN"], color=colors[1], linestyle="--", linewidth=1.2)
        ax.scatter([spec["reqN"]], [spec["achievedPower"]], color=colors[1], s=ps * 14, zorder=5)

    # Custom titles, labels, grid, spines, and axis limits
    if cfg.get("title"):
        sub = f"\n{cfg['subtitle']}" if cfg.get("subtitle") else ""
        ax.set_title(cfg["title"] + sub, fontweight="bold", pad=10)
    if cfg.get("xLabel") and ctype != "corr_heatmap":
        ax.set_xlabel(cfg["xLabel"], fontweight="bold")
    if cfg.get("yLabel") and ctype != "corr_heatmap":
        ax.set_ylabel(cfg["yLabel"], fontweight="bold")

    if ctype != "corr_heatmap":
        if cfg.get("showGrid", True):
            ax.grid(True, axis="y", color="#DFD6CA", linewidth=0.7)
        else:
            ax.grid(False)

        frame = cfg.get("frameStyle", "loro")
        if frame == "seaborn_despine":
            sns.despine(ax=ax)
        elif frame == "spss_box":
            for sp in ax.spines.values():
                sp.set_visible(True)
                sp.set_color("#000000")
                sp.set_linewidth(1.1)
        else:
            for sp in ax.spines.values():
                sp.set_visible(True)
                sp.set_color("#C5B9AA")

    for lim_key, setter in [("xMin", "left"), ("xMax", "right")]:
        val = cfg.get(lim_key, "")
        if val != "" and val is not None:
            try:
                kw = {setter: float(val)}
                ax.set_xlim(**kw)
            except ValueError:
                pass
    for lim_key, setter in [("yMin", "bottom"), ("yMax", "top")]:
        val = cfg.get(lim_key, "")
        if val != "" and val is not None:
            try:
                kw = {setter: float(val)}
                ax.set_ylim(**kw)
            except ValueError:
                pass

    if cfg.get("showStatsBox", True) and spec.get("statsLines") and ctype != "corr_heatmap":
        loc_y = 0.06 if ctype in ("km_survival", "roc_curve", "power_curve") else 0.94
        va = "bottom" if loc_y < 0.5 else "top"
        ax.text(
            0.03, loc_y, "\n".join(spec["statsLines"]),
            transform=ax.transAxes, va=va, ha="left",
            fontsize=float(cfg.get("legendSize", 9.5)),
            bbox=dict(boxstyle="square,pad=0.4", facecolor="#FFFFFF", edgecolor="#B8ADA0", alpha=0.93)
        )

    fig.tight_layout()
    buf_png = io.BytesIO()
    fig.savefig(buf_png, format="png", dpi=300, bbox_inches="tight")
    buf_svg = io.BytesIO()
    fig.savefig(buf_svg, format="svg", bbox_inches="tight")
    plt.close(fig)

    png_b64 = base64.b64encode(buf_png.getvalue()).decode("ascii")
    svg_txt = buf_svg.getvalue().decode("utf-8")
    return f"data:image/png;base64,{png_b64}", svg_txt


class BiostatRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def send_json(self, payload, status=200):
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path.startswith("/api/health"):
            return self.send_json({"ok": True, "engine": "python-seaborn"})
        if self.path.startswith("/api/reports"):
            reports = []
            if os.path.exists(VAULT_FILE):
                try:
                    with open(VAULT_FILE, "r", encoding="utf-8") as f:
                        reports = json.load(f)
                except Exception:
                    reports = []
            return self.send_json({"reports": reports})
        return super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/render_seaborn"):
            try:
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length).decode("utf-8"))
                png_url, svg_txt = render_seaborn_figure(body["spec"], body.get("config", {}))
                return self.send_json({"png_data_url": png_url, "svg": svg_txt})
            except Exception as e:
                return self.send_json({"error": str(e)}, status=400)

        if self.path.startswith("/api/reports"):
            try:
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length).decode("utf-8"))
                reports = body.get("reports", [])
                with open(VAULT_FILE, "w", encoding="utf-8") as f:
                    json.dump(reports, f, ensure_ascii=False, indent=2)
                return self.send_json({"ok": True, "saved": len(reports)})
            except Exception as e:
                return self.send_json({"error": str(e)}, status=400)

        if self.path.startswith("/api/parse_excel"):
            try:
                form = cgi.FieldStorage(
                    fp=self.rfile,
                    headers=self.headers,
                    environ={"REQUEST_METHOD": "POST", "CONTENT_TYPE": self.headers.get("Content-Type")}
                )
                file_item = form["file"]
                raw_bytes = file_item.file.read()
                df = pd.read_excel(io.BytesIO(raw_bytes)).fillna("")
                return self.send_json({"rows": df.to_dict(orient="records")})
            except Exception as e:
                return self.send_json({"error": str(e)}, status=400)

        self.send_json({"error": "Unknown endpoint"}, status=404)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    server = ThreadingHTTPServer(("127.0.0.1", port), BiostatRequestHandler)
    print(f"ATELIER BIOSTATISTICA running at http://localhost:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
