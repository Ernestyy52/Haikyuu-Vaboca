"use client";

import { Component, type ReactNode } from "react";
import { STORAGE_KEYS } from "@/lib/save-state";

interface State {
  error: Error | null;
}

// Catches render/runtime errors anywhere in the app and offers recovery. The
// reset also clears local saves in case a corrupted save is the cause, so the
// player is never stuck on a white screen.
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  private handleReset = (clearSaves: boolean) => {
    if (clearSaves) {
      try {
        Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
      } catch {
        // ignore
      }
    }
    this.setState({ error: null });
    if (typeof window !== "undefined") window.location.reload();
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="error-boundary" role="alert">
        <section>
          <h1>เกิดข้อผิดพลาด</h1>
          <p>เกมสะดุดชั่วคราว ลองโหลดใหม่ หรือรีเซ็ตข้อมูลที่บันทึกไว้หากยังไม่หาย</p>
          <div className="error-boundary__actions">
            <button className="button button--primary" onClick={() => this.handleReset(false)}>
              โหลดใหม่
            </button>
            <button className="button button--ghost" onClick={() => this.handleReset(true)}>
              รีเซ็ตข้อมูลแล้วโหลดใหม่
            </button>
          </div>
        </section>
      </div>
    );
  }
}
