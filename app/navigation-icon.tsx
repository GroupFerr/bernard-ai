const paths:Record<string,string>={
 afiliados:'M3 18h18M5 14l5-5 4 3 6-7m-4 0h4v4',inicio:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',intel:'M3 16l5-6 4 3 8-9m-6 0h6v6',produtos:'m3 7 9-4 9 4-9 4z M3 7v10l9 4 9-4V7m-9 4v10',
 lojas:'M3 10h18l-2-6H5z M5 10v10h14V10m-9 10v-6h5v6',vendas:'M4 5h2l2 11h11l2-8H7m2 12h1m7 0h1',ads:'m3 10 12-4v12L3 14zm3 5 2 6h3l-2-5m9-7 3-2m-3 8 3 2',
 financeiro:'M3 20h18M6 16v-5m6 5V4m6 12V8',config:'M4 7h8m4 0h4M4 17h3m4 0h9 M12 4h4v6h-4zm-5 10h4v6H7z',
 rex:'M3 5h18v14H3zm4 4 3 3-3 3m6 0h4',ofertas:'M5 4h14v17H5zm3 5h8m-8 4h8m-8 4h5',
 guardian:'m12 3 8 3v6q0 5-8 9-8-4-8-9V6zm-3 9 2 2 4-5',equipe:'M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8c0-8 14-8 14 0m0-16c5 0 5 8 0 8m2 3q4 1 4 5',
 headquarters:'M3 21h18M6 21V5l10-2v18m0-12h4v12M9 8h1m2 0h1m-4 4h1m2 0h1m-4 4h1m2 0h1'
};
export default function NavigationIcon({area}:{area:string}){
 return <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[area]}/></svg>;
}
