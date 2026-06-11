using OfficeOpenXml;
using ContactFileParser.Models;
using System.IO;

namespace ContactFileParser.Services
{
    public class ExcelParserService
    {
        public ContactFileModel ParseExcel(Stream stream)
        {
            var result = new ContactFileModel();
            
            using (var package = new ExcelPackage(stream))
            {
                foreach (var worksheet in package.Workbook.Worksheets)
                {
                    var sheet = new FileSheet { Name = worksheet.Name };
                    
                    // Get the used range
                    if (worksheet.Dimension != null)
                    {
                        var startRow = worksheet.Dimension.Start.Row;
                        var endRow = worksheet.Dimension.End.Row;
                        var startCol = worksheet.Dimension.Start.Column;
                        var endCol = worksheet.Dimension.End.Column;
                        
                        // Parse data
                        for (int row = startRow; row <= endRow; row++)
                        {
                            var rowData = new List<string>();
                            for (int col = startCol; col <= endCol; col++)
                            {
                                var cellValue = worksheet.Cells[row, col].Value;
                                rowData.Add(cellValue?.ToString() ?? string.Empty);
                            }
                            sheet.Data.Add(rowData);
                        }
                    }
                    
                    // Identify regions (simple implementation based on empty rows)
                    IdentifyRegions(sheet);
                    
                    result.Sheets.Add(sheet);
                }
            }
            
            return result;
        }
        
        private void IdentifyRegions(FileSheet sheet)
        {
            if (sheet.Data.Count == 0)
                return;
            
            int startRow = 0;
            for (int i = 0; i < sheet.Data.Count; i++)
            {
                // Check if current row is empty
                bool isEmpty = sheet.Data[i].All(cell => string.IsNullOrWhiteSpace(cell));
                
                if (isEmpty && startRow < i - 1)
                {
                    // Found a region
                    var region = new FileRegion
                    {
                        Name = $"Region {sheet.Regions.Count + 1}",
                        StartRow = startRow,
                        EndRow = i - 1
                    };
                    sheet.Regions.Add(region);
                    startRow = i + 1;
                }
            }
            
            // Add the last region if it exists
            if (startRow < sheet.Data.Count - 1)
            {
                var region = new FileRegion
                {
                    Name = $"Region {sheet.Regions.Count + 1}",
                    StartRow = startRow,
                    EndRow = sheet.Data.Count - 1
                };
                sheet.Regions.Add(region);
            }
        }
        
        public byte[] ExportToExcel(ContactFileModel model)
        {
            using (var package = new ExcelPackage())
            {
                foreach (var sheet in model.Sheets)
                {
                    var worksheet = package.Workbook.Worksheets.Add(sheet.Name);
                    
                    // Write data
                    for (int row = 0; row < sheet.Data.Count; row++)
                    {
                        for (int col = 0; col < sheet.Data[row].Count; col++)
                        {
                            worksheet.Cells[row + 1, col + 1].Value = sheet.Data[row][col];
                        }
                    }
                }
                
                return package.GetAsByteArray();
            }
        }
        
        public byte[] ExportToCsv(ContactFileModel model)
        {
            using (var memoryStream = new MemoryStream())
            using (var writer = new StreamWriter(memoryStream))
            {
                foreach (var sheet in model.Sheets)
                {
                    writer.WriteLine($"Sheet: {sheet.Name}");
                    
                    foreach (var row in sheet.Data)
                    {
                        var csvRow = string.Join(",", row.Select(cell => {
                            var escaped = cell.Replace("\"", "\\\"");
                            return $"\"{escaped}\"";
                        }));
                        writer.WriteLine(csvRow);
                    }
                    
                    writer.WriteLine();
                }
                
                writer.Flush();
                return memoryStream.ToArray();
            }
        }
    }
}