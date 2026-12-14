# TC CourseCompass

## Run the local preview

From the project folder, run `python3 preview_server.py` and open [http://127.0.0.1:8767/](http://127.0.0.1:8767/). The original static-only preview can still be started with `python3 -m http.server 8765 --bind 127.0.0.1`, but AI recommendations require the preview server.

For AI ranking, the For You page uses a locally running OpenAI-compatible chat completion server at `http://127.0.0.1:8768` with a model loaded. For example, a local llama.cpp server can be started with `llama-server -m /path/to/your/model.gguf --host 127.0.0.1 --port 8768 -c 4096`. Models and executables are not included in this repository. Recommendations run on that local service; they may be inaccurate and use up to eight keyword-matched Spring 2027 sections. Without the model, the preview server shows labeled keyword matches. The static server does not support For You.

The program and requirement labels are fictional interface examples and are not official degree guidance. Replace them with verified program requirements before relying on them for academic planning.
