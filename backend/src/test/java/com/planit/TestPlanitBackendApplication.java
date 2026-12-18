package com.planit;

import org.springframework.boot.SpringApplication;

public class TestPlanitBackendApplication {

	public static void main(String[] args) {
		SpringApplication.from(PlanitBackendApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
