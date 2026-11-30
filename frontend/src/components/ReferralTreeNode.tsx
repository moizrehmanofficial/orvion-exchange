"use client";

import { useState } from "react";
import { ChevronRightIcon } from "./icons";

export interface TreeNodeData {
  _id: string;
  fullName: string;
  email: string;
  kycStatus: string;
  createdAt: string;
  children: TreeNodeData[];
}

export default function ReferralTreeNode({ node, isRoot = false }: { node: TreeNodeData; isRoot?: boolean }) {
  const [collapsed, setCollapsed] = useState(false);
  const hasChildren = node.children && node.children.length > 0;

  const kycColor =
    node.kycStatus === "approved"
      ? "bg-green-500"
      : node.kycStatus === "pending"
      ? "bg-orange-400"
      : "bg-slate-300";

  return (
    <div className="pl-4">
      <div
        className={`flex items-center gap-2 py-2 pr-3 rounded-xl mb-1 ${
          isRoot ? "bg-blue-600 text-white" : "bg-white border border-slate-100"
        }`}
      >
        {hasChildren && (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className={`shrink-0 ${isRoot ? "text-white" : "text-slate-400"} transition-transform ${
              collapsed ? "" : "rotate-90"
            }`}
          >
            <ChevronRightIcon />
          </button>
        )}
        {!hasChildren && <span className="w-[18px] shrink-0" />}
        <span className={`w-2 h-2 rounded-full shrink-0 ${kycColor}`} />
        <div className="min-w-0">
          <p className={`text-sm font-medium truncate ${isRoot ? "text-white" : "text-slate-800"}`}>
            {node.fullName}
          </p>
          <p className={`text-xs truncate ${isRoot ? "text-blue-100" : "text-slate-400"}`}>
            {node.email}
          </p>
        </div>
      </div>

      {hasChildren && !collapsed && (
        <div className="border-l-2 border-slate-200 ml-2">
          {node.children.map((child) => (
            <ReferralTreeNode key={child._id} node={child} />
          ))}
        </div>
      )}
    </div>
  );
}