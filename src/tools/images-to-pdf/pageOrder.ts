export function moveItem<Item>(items: Item[], fromIndex: number, toIndex: number): Item[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return items;
  }

  const nextItems = items.slice();
  const [movedItem] = nextItems.splice(fromIndex, 1);
  if (movedItem === undefined) {
    return items;
  }
  nextItems.splice(toIndex, 0, movedItem);
  return nextItems;
}

export function moveItemByOffset<Item>(items: Item[], index: number, offset: number): Item[] {
  return moveItem(items, index, index + offset);
}

export function removeItemAt<Item>(items: Item[], index: number): Item[] {
  if (index < 0 || index >= items.length) {
    return items;
  }
  return items.filter((_, itemIndex) => itemIndex !== index);
}
