package ca.sait.campusfix;

import org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class WebServerConfiguration {
    @Bean
    TomcatServletWebServerFactory webServerFactory() {
        // NIO2 uses Windows completion ports and avoids this machine's failing AF_UNIX selector pipe.
        var factory=new TomcatServletWebServerFactory();
        factory.setProtocol("org.apache.coyote.http11.Http11Nio2Protocol");
        return factory;
    }
}
