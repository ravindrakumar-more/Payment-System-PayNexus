package com.paynexus.shared.jpa;

import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Transient;
import org.springframework.data.domain.Persistable;

/**
 * Base for entities whose id is assigned by the application (e.g. {@code usr_...}).
 *
 * <p>Without this, Spring Data sees a non-null id and calls {@code merge()} instead of {@code persist()} on
 * {@code save()}: that costs an extra SELECT and, worse, returns a copy, so later changes made to the
 * original instance inside the same transaction are silently lost.
 */
@MappedSuperclass
public abstract class AssignedIdEntity implements Persistable<String> {

    @Transient
    private boolean isNew = true;

    @Override
    public boolean isNew() {
        return isNew;
    }

    @PostLoad
    @PostPersist
    void markNotNew() {
        this.isNew = false;
    }
}
