import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { android, embedded, guide } from "./platform";
import { Modal } from "./ui";

const release =
  import.meta.env.VITE_APK_URL ??
  "https://github.com/xgxt-xg/shiguang/releases/latest";
const web =
  import.meta.env.MODE === "web" &&
  !android &&
  /^https?:$/.test(location.protocol);
const mode = matchMedia("(display-mode: standalone)");
const standalone = () =>
  mode.matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone;
type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
function installed() {
  try {
    return standalone() || localStorage.getItem("shiguang:installed") === "yes";
  } catch {
    return standalone();
  }
}

export function useInstall() {
  const [hidden, hide] = useState(installed),
    [prompt, save] = useState<InstallEvent>(),
    [dismissed, dismiss] = useState(false),
    [help, explain] = useState("");
  useEffect(() => {
    if (!web) return;
    function offer(e: Event) {
      e.preventDefault();
      if (!standalone()) {
        try {
          localStorage.removeItem("shiguang:installed");
        } catch {
          /* no storage */
        }
        hide(false);
        save(e as InstallEvent);
      }
    }
    function finish() {
      hide(true);
      save(undefined);
      explain("");
      try {
        localStorage.setItem("shiguang:installed", "yes");
      } catch {
        /* storage may be restricted */
      }
    }
    function changed() {
      hide(installed());
    }
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", finish);
    mode.addEventListener?.("change", changed);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", finish);
      mode.removeEventListener?.("change", changed);
    };
  }, []);
  async function install() {
    if (embedded) return explain(guide);
    if (prompt) {
      save(undefined);
      try {
        await prompt.prompt();
        if ((await prompt.userChoice).outcome === "accepted") hide(true);
        return;
      } catch {
        /* fall through to platform instructions */
      }
    }
    const apple =
      /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    explain(
      apple
        ? "请在 Safari 中打开，轻点「分享」，选择「添加到主屏幕」。"
        : "请在 Chrome 或 Edge 菜单中选择「安装应用」或「添加到主屏幕」。若已安装，可直接从桌面打开。",
    );
  }
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const button =
    web && !hidden ? (
      <button className="link" onClick={install}>
        {mobile ? "📲 安装到手机桌面" : "📲 安装到桌面"}
      </button>
    ) : null;
  return {
    banner:
      button &&
      !dismissed &&
      (prompt ||
        embedded ||
        /Android|iPhone|iPad/i.test(navigator.userAgent)) ? (
        <div className="tip between mb-3">
          {button}
          <button
            className="icon"
            aria-label="关闭安装提示"
            onClick={() => dismiss(true)}
          >
            <X size={16} />
          </button>
        </div>
      ) : null,
    settings:
      !android && (button || /^https:\/\//i.test(release)) ? (
        <div className="chips">
          {button}
          {/^https:\/\//i.test(release) && (
            <small className="muted w-full">
              安卓旧版换签提醒：先在旧应用「足迹 → 数据管理」导出 JSON
              到应用外，确认备份可用后再换装。
            </small>
          )}
          {/^https:\/\//i.test(release) && (
            <a
              href={release}
              className="soft"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (embedded) {
                  e.preventDefault();
                  explain(guide);
                }
              }}
            >
              📥 下载安卓安装包（APK）
            </a>
          )}
        </div>
      ) : null,
    help: help ? (
      <Modal title="在手机上打开" close={() => explain("")}>
        <p>{help}</p>
        <button className="primary w-full mt-4" onClick={() => explain("")}>
          知道了
        </button>
      </Modal>
    ) : null,
  };
}
