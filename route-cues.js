// Start times in seconds, synchronized with route-tour.mp3.
window.routeCues = [
  {"at": 0, "scene": "intro", "text": "Can a model watch a video tour and give directions for a different walk?", "chapter": "Route planning"},
  {"at": 4.581, "scene": "bench", "text": "In VSI-Bench, the model fills in missing turns between landmarks."},
  {"at": 9.228, "scene": "compare", "text": "Spatial4D-Bench extends the task across rooms."},
  {"at": 13.082, "scene": "long", "text": "On these longer routes, GPT-5 achieved about 33 percent accuracy."},
  {"at": 18.705, "scene": "points", "text": "The proposed method tackles VSI-Bench by reconstructing a floor plan from video.", "chapter": "From video to floor plan"},
  {"at": 24.784, "scene": "pair", "text": "In this example, the walker starts facing a pair of speakers."},
  {"at": 28.663, "scene": "plan", "text": "Placing them incorrectly gave the model the wrong starting direction."},
  {"at": 32.973, "scene": "answer", "text": "Matching the pair across views helped recover all three turns. Left, right, left."},
  {"at": 38.604, "scene": "loss", "text": "With fewer frames, the system failed to find a valid route in all five trials.", "chapter": "Testing the method"},
  {"at": 43.771, "scene": "fixed", "text": "Keeping the original matches restored the correct route every time."},
  {"at": 48.175, "scene": "test", "text": "Would a floor plan improve on answers from video alone?"},
  {"at": 51.854, "scene": "test", "text": "The proposed test uses ten unseen videos and scores only complete, correct routes."},
  {"at": 57.64, "scene": "lab", "text": "At Stanford, ReScene4D identifies the same objects across repeated scans.", "chapter": "Gradient Spaces"},
  {"at": 63.708, "scene": "sites", "text": "The Nothing Stands Still dataset captures buildings at different stages of construction."},
  {"at": 69.051, "scene": "cife", "text": "Iro Armeni and Emily Steiner study construction progress in their CIFE project,"},
  {"at": 75.33, "scene": "cife", "text": "Queryable Spatio-Temporal 4D Representation for Construction Progress Monitoring."},
  {"at": 80.931, "scene": "view", "text": "The proposed study asks whether a new camera angle can be mistaken for a new wall."},
  {"at": 85.99, "scene": "close", "text": "Which directions must change when a passage closes?"}
];
