#pragma once
#include "Arduino.h"
#include "TinyGsmClient.h"
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
#include <unistd.h>
// A pretend HTTP client that really talks to the server (plain http, on this computer).
class HttpClient {
  const char* host; int port; int code = 0; std::string body;
 public:
  HttpClient(TinyGsmClient&, const char* h, int p) : host(h), port(p) {}
  void setHttpResponseTimeout(int) {}
  void stop() {}
  int post(const char* path, const char* ctype, const String& data) {
    g_http_calls++;
    if (!g_gprs || !g_net_up) { g_http_fail++; return -2; }
    usleep(1100000);   // the real server ignores a single point that comes less than 1 second after the last one; a real tracker is never that fast
    int fd = socket(AF_INET, SOCK_STREAM, 0);
    sockaddr_in a{}; a.sin_family = AF_INET; a.sin_port = htons(port); inet_pton(AF_INET, host, &a.sin_addr);
    if (connect(fd, (sockaddr*)&a, sizeof a) != 0) { close(fd); g_http_fail++; return -2; }
    std::string req = std::string("POST ") + path + " HTTP/1.1\r\nHost: " + host + "\r\nContent-Type: " + ctype +
                      "\r\nContent-Length: " + std::to_string(data.s.size()) + "\r\nConnection: close\r\n\r\n" + data.s;
    send(fd, req.data(), req.size(), 0);
    std::string resp; char b[2048]; ssize_t n;
    while ((n = recv(fd, b, sizeof b, 0)) > 0) { resp.append(b, (size_t)n); }
    close(fd);
    size_t sp = resp.find(' '); code = (sp == std::string::npos) ? 0 : atoi(resp.c_str() + sp + 1);
    size_t he = resp.find("\r\n\r\n"); body = (he == std::string::npos) ? "" : resp.substr(he + 4);
    return 0;
  }
  int responseStatusCode() { return code; }
  String responseBody() { return String(body); }
};
