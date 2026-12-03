export function formatCount(value) {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatProductCount(value) {
  return `${formatCount(value)} ${value === 1 ? "product" : "products"} found`;
}
