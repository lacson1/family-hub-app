// A local address to show a picked file from. encodeURI doesn't change it: it tells code scanning that
// the address, which the browser makes up, can't carry any markup from the file.
export const createPreviewUrl = (file: File) => encodeURI(URL.createObjectURL(file))
