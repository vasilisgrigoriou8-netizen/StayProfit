export function exportTable(name:string, rows:(string|number)[][], excel:boolean) {
  const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const csv=(s:string|number)=>'"'+String(typeof s==='string' && /^[=+@\-\t\r]/.test(s)?"'"+s:s).replaceAll('"','""')+'"'
  const data=excel
    ? '<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="StayProfit"><Table>'+rows.map(row=>'<Row>'+row.map(v=>'<Cell><Data ss:Type="'+(typeof v==='number'?'Number':'String')+'">'+escape(String(v))+'</Data></Cell>').join('')+'</Row>').join('')+'</Table></Worksheet></Workbook>'
    : '\uFEFF'+rows.map(row=>row.map(csv).join(';')).join('\r\n')
  const url=URL.createObjectURL(new Blob([data],{type:excel?'application/vnd.ms-excel':'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download=name+(excel?'.xml':'.csv');a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
