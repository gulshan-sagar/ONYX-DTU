import React from "react";
import { ChevronRight, Home } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  page?: string;
  onClick?: () => void;
  active?: boolean;
}

interface BreadcrumbNavProps {
  items: BreadcrumbItem[];
  onNavigateHome?: () => void;
  className?: string;
}

export function BreadcrumbNav({ items, onNavigateHome, className = "" }: BreadcrumbNavProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={`onyx-breadcrumbs-container flex items-center text-xs text-[var(--onyx-text-secondary)] py-1 ${className}`}
    >
      <ol
        itemScope
        itemType="https://schema.org/BreadcrumbList"
        className="flex items-center gap-1.5 flex-wrap list-none p-0 m-0"
      >
        {/* Root crumb */}
        <li
          itemProp="itemListElement"
          itemScope
          itemType="https://schema.org/ListItem"
          className="flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={onNavigateHome}
            className="flex items-center gap-1 text-[var(--onyx-text-muted)] hover:text-[var(--onyx-accent)] transition font-medium focus:outline-none"
            itemProp="item"
          >
            <Home size={12} className="shrink-0" />
            <span itemProp="name">Workspace</span>
          </button>
          <meta itemProp="position" content="1" />
        </li>

        {items.map((item, index) => {
          const position = index + 2;
          const isLast = index === items.length - 1;

          return (
            <React.Fragment key={`${item.label}-${index}`}>
              <ChevronRight size={11} className="text-[var(--onyx-text-muted)] opacity-60 shrink-0" />
              <li
                itemProp="itemListElement"
                itemScope
                itemType="https://schema.org/ListItem"
                className="flex items-center"
              >
                {isLast || item.active ? (
                  <span
                    aria-current="page"
                    itemProp="name"
                    className="font-semibold text-[var(--onyx-text-primary)] truncate max-w-[200px]"
                  >
                    {item.label}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={item.onClick}
                    itemProp="item"
                    className="text-[var(--onyx-text-muted)] hover:text-[var(--onyx-text-primary)] transition font-medium focus:outline-none truncate max-w-[150px]"
                  >
                    <span itemProp="name">{item.label}</span>
                  </button>
                )}
                <meta itemProp="position" content={String(position)} />
              </li>
            </React.Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
