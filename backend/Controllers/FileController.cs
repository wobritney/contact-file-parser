using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Http;
using ContactFileParser.Services;
using ContactFileParser.Models;
using System.IO;

namespace ContactFileParser.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class FileController : ControllerBase
    {
        private readonly ExcelParserService _parserService;
        
        public FileController()
        {
            _parserService = new ExcelParserService();
        }
        
        [HttpPost("upload")]
        public IActionResult Upload(IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest("No file uploaded");
            }
            
            try
            {
                using (var stream = file.OpenReadStream())
                {
                    var result = _parserService.ParseExcel(stream);
                    return Ok(result);
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }
        
        [HttpPost("export/excel")]
        public IActionResult ExportToExcel([FromBody] ContactFileModel model)
        {
            try
            {
                var data = _parserService.ExportToExcel(model);
                return File(data, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "contact_file.xlsx");
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }
        
        [HttpPost("export/csv")]
        public IActionResult ExportToCsv([FromBody] ContactFileModel model)
        {
            try
            {
                var data = _parserService.ExportToCsv(model);
                return File(data, "text/csv", "contact_file.csv");
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { error = ex.Message });
            }
        }
    }
}
