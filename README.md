# TC CourseCompass

## Run the local preview

From the project folder, run `python3 preview_server.py` and open [http://127.0.0.1:8767/](http://127.0.0.1:8767/). The original static-only preview can still be started with `python3 -m http.server 8765 --bind 127.0.0.1`, but AI recommendations require the preview server.

The For You page needs a locally running OpenAI-compatible chat completion server at `http://127.0.0.1:8768` with a model loaded. For example, a local llama.cpp server can be started with `llama-server -m /path/to/your/model.gguf --host 127.0.0.1 --port 8768 -c 4096`. Models and executables are not included in this repository. Recommendations run on that local service; they may be inaccurate and depend on sample course descriptions. The rest of the app works without the model.

The program and requirement labels are fictional interface examples and are not official degree guidance. Replace them with verified program requirements before relying on them for academic planning.
