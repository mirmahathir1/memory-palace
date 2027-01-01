/** Whether the device is a phone or tablet, with no mouse to look around with. */
export const isTouch = window.matchMedia('(hover: none)').matches;
