// Called after hydration or lazy loading, once the studio leaves its inert state.
export function focusStudioTitle(title: HTMLHeadingElement | null) {
  if (title && document.activeElement === document.body) title.focus({preventScroll:true});
}
