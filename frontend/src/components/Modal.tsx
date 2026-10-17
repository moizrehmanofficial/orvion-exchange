"use client";

import { CloseIcon } from "./icons";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export default function Modal({ title, onClose, children }: ModalProps) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end justify-center z-50">
      <div className="w-full max-w-[430px] bg-white rounded-t-[28px] p-6 pb-8 max-h-[85vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-5">
          <h2 className="font-semibold text-lg">{title}</h2>
          <button onClick={onClose} className="text-slate-400">
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}