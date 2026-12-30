use std::sync::{atomic::AtomicBool, Arc, RwLock};

use bollard::Docker;

pub struct AppState {
    docker: RwLock<Docker>,
    pub cancel_stats: Arc<AtomicBool>,
    pub cancel_logs: Arc<AtomicBool>,
}

impl AppState {
    pub fn default() -> Self {
        let docker = match Docker::connect_with_defaults() {
            Ok(docker) => docker,
            Err(e) => {
                panic!("Failed To Connect: {}", e);
            }
        };
        AppState {
            docker: RwLock::new(docker),
            cancel_stats: Arc::new(AtomicBool::new(false)),
            cancel_logs: Arc::new(AtomicBool::new(false)),
        }
    }

    pub fn docker(&self) -> Docker {
        self.docker
            .read()
            .expect("Docker client lock poisoned")
            .clone()
    }

    pub fn set_docker(&self, docker: Docker) {
        *self.docker.write().expect("Docker client lock poisoned") = docker;
    }
}
