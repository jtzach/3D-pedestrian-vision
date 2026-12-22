// Start times in seconds, synchronized with route-tour.mp3.
window.routeCues = [
  {"at": 0, "scene": "intro", "text": "Can you find your way across this room after just one video tour?", "chapter": "The challenge"},
  {"at": 4.98, "scene": "goal", "text": "My goal is to solve the Route Plan task in VSI-Bench."},
  {"at": 9.427, "scene": "choices", "text": "The model has to fill in every missing turn along a different walk."},
  {"at": 14.283, "scene": "points", "text": "My prototype builds a floor plan from video.", "chapter": "A working example"},
  {"at": 18.132, "scene": "pair", "text": "At first, it confused the speakers and faced the wrong way."},
  {"at": 22.51, "scene": "plan", "text": "Matching the same objects across views helped fix that."},
  {"at": 26.585, "scene": "answer", "text": "On this familiar example, it recovered all three turns. Left, right, left."},
  {"at": 32.443, "scene": "loss", "text": "With fewer frames, all five runs failed."},
  {"at": 35.699, "scene": "fixed", "text": "Keeping the original object matches restored the correct route every time."},
  {"at": 41.344, "scene": "test", "text": "On ten unseen videos, I’d compare direct answers with predictions from the map.", "chapter": "The proposed test"},
  {"at": 47.732, "scene": "cife", "text": "I’d also love to contribute to the CIFE project on construction progress monitoring.", "chapter": "Stanford CIFE"},
  {"at": 54.633, "scene": "close", "text": "Can we tell what really changed on site, even when the camera moves?"}
];
