package com.paynexus.identity.internal;

import java.util.List;

import com.paynexus.identity.UserView;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin · Users")
@RestController
@RequestMapping("/api/v1/admin/users")
class AdminUserController {

    private final IdentityService identity;

    AdminUserController(IdentityService identity) {
        this.identity = identity;
    }

    @GetMapping
    List<UserView> all() {
        return identity.allUsers();
    }
}
