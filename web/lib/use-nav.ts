"use client";

import * as React from "react";
import { useMediaQuery } from "./use-media-query";

const KEY = "raven:nav-collapsed";
const CHANGE_EVENT = "raven:nav-change";

function readPinned(): boolean {
  return localStorage.getItem(KEY) === "1";
}

function subscribePinned(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
  };
}

export function useNav() {
  const narrow = useMediaQuery("(max-width: 1039px)");
  const pinned = React.useSyncExternalStore(subscribePinned, readPinned, () => false);

  const toggle = React.useCallback(() => {
    localStorage.setItem(KEY, pinned ? "0" : "1");
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, [pinned]);

  return { collapsed: narrow || pinned, canToggle: !narrow, toggle };
}
