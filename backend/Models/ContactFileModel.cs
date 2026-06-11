namespace ContactFileParser.Models
{
    public class ContactFileModel
    {
        public List<FileSheet> Sheets { get; set; } = new List<FileSheet>();
    }

    public class FileSheet
    {
        public string Name { get; set; }
        public List<List<string>> Data { get; set; } = new List<List<string>>();
        public List<FileRegion> Regions { get; set; } = new List<FileRegion>();
    }

    public class FileRegion
    {
        public string Name { get; set; }
        public int StartRow { get; set; }
        public int EndRow { get; set; }
        public double Weight { get; set; } = 0.0;
        public int Score { get; set; } = 100;
    }

    public class MappingModel
    {
        public string Header { get; set; }
        public string AssessmentItem { get; set; }
    }

    public class AssessmentModel
    {
        public string? ItemName { get; set; }
        public string? ExpectedValue { get; set; }
        public string? ActualValue { get; set; }
        public bool IsCorrect { get; set; }
    }

    public class ScoreModel
    {
        public Dictionary<string, int> RegionScores { get; set; } = new Dictionary<string, int>();
        public double TotalScore { get; set; }
    }
}
