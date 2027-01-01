/** A page with only this picture on 4x6 inch paper. It prints itself once the picture is there. */
export const printPage = (src: string, landscape: boolean) => `<!doctype html><title>MogShot</title>
<style>@page{size:${landscape ? "6in 4in" : "4in 6in"};margin:0}html,body{margin:0;height:100%}img{display:block;width:100%;height:100%;object-fit:contain}</style>
<img src="${src}" onload="print()">`;
