# The Render service is I/O-bound on requests to the remote Neon database.
# Keep one process on the free instance and allow independent requests to wait concurrently.
workers = 1
worker_class = "gthread"
threads = 4
