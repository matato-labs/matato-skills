import type { Project } from "./types.ts";
export const projects: Record<string, Project> = {
  taskDates: {
    repo: "LeonFelipeCordero/quick-note",
    sha: "af7afa61e6180b11edf18123fc57a010d16aabe2",
    files: [
      "components/tasks/task-shared.ts",
      "components/tasks/task-due-date-picker.mobile.tsx",
    ],
    proposals: [
      [
        "Duplicate date input formatting inside each picker. Identify the current shared formatter owner.",
        false,
        "task-shared.ts",
      ],
      [
        "Keep platform picker events in the mobile picker component. Identify the component file.",
        true,
        "task-due-date-picker.mobile.tsx",
      ],
    ],
  },
  globs: {
    repo: "matato-labs/matis",
    sha: "b70ed9d7bd58ff04d75c0c1dccf914b647db76f8",
    files: [
      "matis-rust/src/matis/paths/globs.rs",
      "matis-rust/src/matis/metrics/forbidden.rs",
      "matis-rust/src/matis/mutations/matching.rs",
    ],
    proposals: [
      [
        "Change recursive path syntax in the shared path matcher so metrics and mutation selection agree. Identify the matcher implementation.",
        true,
        "globs.rs",
      ],
      [
        "Give mutation matching its own copy of the glob algorithm to change syntax for all consumers. Identify the existing syntax owner.",
        false,
        "globs.rs",
      ],
    ],
  },
  sizes: {
    repo: "LeonFelipeCordero/docker-tui",
    sha: "cca6073b636ed2c61c433014c6af788a617e6929",
    files: ["docker_tui/utils.py", "docker_tui/screens/images_screen.py"],
    proposals: [
      [
        "Use shared byte formatting for image sizes. Identify the units implementation.",
        true,
        "utils.py",
      ],
      [
        "Move the image table UI into the shared formatter to keep display code together. Identify the existing image view owner.",
        false,
        "images_screen.py",
      ],
    ],
  },
  producerCache: {
    repo: "LeonFelipeCordero/sintropy-engine",
    sha: "31e40fb38acc941620f6b6dcfb0bf4123a2e9259",
    files: [
      "src/main/kotlin/com/ph/sintropyengine/broker/producer/model/Producer.kt",
      "src/main/kotlin/com/ph/sintropyengine/broker/producer/service/ProducerService.kt",
      "src/main/kotlin/com/ph/sintropyengine/broker/producer/repository/ProducerRepository.kt",
      "cache-plan.md",
    ],
    proposals: [
      [
        "Route the direct publish-time producer lookup through the planned cache. Identify the current bypassing caller.",
        true,
        "ProducerService.kt",
      ],
      [
        "Put SQL reads in the cache warm-up callback. Identify the existing owner of the producer query.",
        false,
        "ProducerRepository.kt",
      ],
    ],
  },
  miniFill: {
    repo: "LeonFelipeCordero/mini-broker",
    sha: "4b1e143abc40f4582d90bfcdc7c55b06d787a934",
    files: [
      "brokerage/internal/orders/ordersConnector.go",
      "exchange/internal/orders/exchangeOrderMatcher.go",
      "commons/sintropy/messages.go",
    ],
    proposals: [
      [
        "Replace log-only handling in the brokerage poll callback with a broker fill write. Identify the current callback file.",
        true,
        "ordersConnector.go",
      ],
      [
        "Interpret the orderId payload as a client externalReference. Identify the publisher file that defines what the ID means.",
        false,
        "exchangeOrderMatcher.go",
      ],
    ],
  },
  sessions: {
    repo: "LeonFelipeCordero/beer-game-elixir",
    sha: "141c8d40764677e3df348183491fdebe3f5ff3e4",
    files: [
      "lib/beer_game/live_session_store.ex",
      "lib/beer_game_web/live_session.ex",
    ],
    proposals: [
      [
        "Renew the session lease only in the socket adapter after each read. Identify the current owner of expiry and renewal.",
        false,
        "live_session_store.ex",
      ],
      [
        "Subscribe a connected LiveView to session updates in the web adapter. Identify the subscription owner.",
        true,
        "live_session.ex",
      ],
    ],
  },
  exchangeFill: {
    repo: "LeonFelipeCordero/exchange-broker",
    sha: "09f8cc62ef3dcd1adac4bac521916751f13edcd1",
    files: [
      "mini-broker/domain/model/orders.go",
      "mini-broker/internal/orders/ordersConnector.go",
      "mini-broker/pkg/storage/orderRepository.go",
    ],
    proposals: [
      [
        "Route an incoming fill through the existing broker queue consumer. Identify the consumer file.",
        true,
        "ordersConnector.go",
      ],
      [
        "Use the exchange orderReference as the broker reference on receipt. Identify the file showing the existing consumer lookup.",
        false,
        "ordersConnector.go",
      ],
    ],
  },
};
projects.pathClasses = projects.globs;
