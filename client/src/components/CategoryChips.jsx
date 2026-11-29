import { useMemo } from 'react';
import { chipClass, keepInView } from './ui/chips';

/**
 * Horizontal scrolling category filter with an "all" chip. Categories without
 * products are hidden (nothing to filter) unless currently selected.
 */
export default function CategoryChips({ categories, products, selected = '', onSelect }) {
  const counts = useMemo(() => {
    const m = new Map();
    for (const p of products) m.set(p.categoryId || 'none', (m.get(p.categoryId || 'none') || 0) + 1);
    return m;
  }, [products]);

  const visible = categories.filter((c) => counts.get(c._id) || c._id === selected);
  const items = [
    { id: '', label: 'બધી', count: products.length },
    ...visible.map((c) => ({ id: c._id, label: c.nameGujarati, count: counts.get(c._id) || 0 })),
    ...(counts.get('none') ? [{ id: 'none', label: 'કેટેગરી વગર', count: counts.get('none') }] : []),
  ];

  return (
    <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {items.map((item) => {
        const active = selected === item.id;
        return (
          <button
            key={item.id || 'all'}
            type="button"
            ref={active ? keepInView : undefined}
            onClick={() => onSelect(item.id)}
            aria-pressed={active}
            className={chipClass(active)}
          >
            {item.label}
            <span className={`num text-[12px] ${active ? 'opacity-85' : 'text-muted'}`}>{item.count}</span>
          </button>
        );
      })}
    </div>
  );
}
