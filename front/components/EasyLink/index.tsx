'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

const DONE_ATTR = 'data-easy-link-done';
// かんたんリンクのローダーが bundle.js の script 要素に付ける id
const BUNDLE_ID = 'msmaflink';

type EasyLinkQueue = { q?: IArguments[] };

declare global {
  interface Window {
    msmaflink?: EasyLinkQueue;
  }
}

// bundle.js はキューを DOMContentLoaded と load のときにしか描かない。
// ページを読み終えた後（hydration 後・クライアント遷移後）に差し込んだ分は、
// window に DOMContentLoaded を送り直して描かせる（描き済みの箱は bundle.js 側で飛ばされる）。
// bundle.js の描画関数を外から呼ぶ手段は無い。送るのは window だけで document には届かない
// （DOMContentLoaded は普通 document で待つので、他のスクリプトの初期化はまず巻き込まない）。
function render() {
  window.dispatchEvent(new Event('DOMContentLoaded'));
}

// 前の記事のキューが残っていると、bundle.js が DOM から消えた script を辿って描画が途中で止まりうる。
// DOM に残っている script から積まれたものだけ残す。
function pruneQueue() {
  const holder = window.msmaflink;
  if (!holder?.q) return;
  holder.q = holder.q.filter((args) => {
    const script = (args as IArguments & { currentScript?: Element | null }).currentScript;
    return !!script && script.isConnected;
  });
}

// bundle.js の読み込みが済んでいれば今描き、まだなら読み込み後に描く。
// 読み込み済みの印は bundle の script 要素に残す（アンマウント中に読み終えても取りこぼさない）。
function renderWhenReady() {
  const bundle = document.getElementById(BUNDLE_ID);
  if (!bundle) return;
  if (bundle.dataset.loaded === 'true') {
    render();
    return;
  }
  if (bundle.dataset.waiting === 'true') return;
  bundle.dataset.waiting = 'true';
  bundle.addEventListener(
    'load',
    () => {
      bundle.dataset.loaded = 'true';
      render();
    },
    { once: true },
  );
  // 読み込みに失敗したら bundle の script 要素を外す。残すとローダーが「読み込み済み」とみなし、
  // 次の記事でも bundle.js を取り直さず、リロードするまで箱が出ない
  bundle.addEventListener('error', () => bundle.remove(), { once: true });
}

// もしもアフィリエイトの「かんたんリンク」を実行する。
// 規約でコードの改変が禁止されているため、サーバー側で変えずに渡された文字列をそのまま innerHTML に入れ、
// script 要素だけ作り直して（innerHTML で入れた script は実行されない）実行させる。
export default function EasyLink() {
  const pathname = usePathname();

  useEffect(() => {
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>('.easy-link[data-easy-link]'),
    ).filter((el) => !el.hasAttribute(DONE_ATTR));
    if (targets.length === 0) return;

    pruneQueue();
    targets.forEach((el) => {
      el.setAttribute(DONE_ATTR, 'true');
      el.innerHTML = el.getAttribute('data-easy-link') ?? '';
      el.querySelectorAll('script').forEach((old) => {
        const script = document.createElement('script');
        Array.from(old.attributes).forEach((a) => script.setAttribute(a.name, a.value));
        script.textContent = old.textContent;
        old.replaceWith(script);
      });
    });
    renderWhenReady();
  }, [pathname]);

  return null;
}
