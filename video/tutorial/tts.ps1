# Narration for the tutorial video: reads a JSON list of {text, out} jobs
# and writes each text as a WAV file with Windows speech (System.Speech).
# Called by build.js. ASCII only on purpose (Windows PowerShell 5.1).
param([string]$Jobs, [string]$Voice = "Microsoft David Desktop", [int]$Rate = 0)
Add-Type -AssemblyName System.Speech
$list = [IO.File]::ReadAllText($Jobs, [Text.Encoding]::UTF8) | ConvertFrom-Json
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice($Voice)
$s.Rate = $Rate
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
foreach ($j in $list) {
  $s.SetOutputToWaveFile($j.out, $fmt)
  $s.Speak($j.text)
  $s.SetOutputToNull()
}
$s.Dispose()
