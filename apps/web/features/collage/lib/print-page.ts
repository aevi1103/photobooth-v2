/** A page with only the collage. It prints itself once the picture is there. */
export const printPage = (src: string) => `<!doctype html><title>Collage</title>
<style>@page{size:4in 6in;margin:0}html,body{margin:0;height:100%}img{display:block;width:100%;height:100%;object-fit:contain}</style>
<img src="${src}" onload="print()">`;
