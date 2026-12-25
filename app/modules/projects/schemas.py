from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator, model_validator

from .domain import (
    CHARGING_TYPES,
    PROJECT_STATUSES,
    RAG_HEALTHS,
    SBUS,
    TECHNOLOGIES,
    parse_iso_date,
)

TechnologyLiteral = Literal["AI", "Web", "RPA", "App", "Others"]
SbuLiteral = Literal["CBPS", "PGDC", "GBS", "EUSS", "R&D", "Tech Stack", "WTPS", "CAMS"]
ChargingTypeLiteral = Literal["Chargeback", "SHI", "SCR", "TBD"]
StatusLiteral = Literal[
    "Not Started", "In Progress", "At Risk", "Delayed", "Completed", "On Hold", "Cancelled"
]
RagLiteral = Literal["Green", "Amber", "Red"]
REMARKS_MAX_LENGTH = 1000


def _validate_iso_required(v: str, field_name: str) -> str:
    if not v or not isinstance(v, str):
        raise ValueError(f"{field_name} is required")
    parse_iso_date(v.strip())
    return v.strip()


def _validate_iso_optional(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    s = v.strip()
    if not s:
        return None
    parse_iso_date(s)
    return s


class EngagementIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)

    @field_validator("name")
    @classmethod
    def check_not_blank(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if not cleaned:
            raise ValueError("Client Engagement name is required")
        return cleaned


class PhaseIn(BaseModel):
    id: Optional[str] = None
    name: str = Field(..., min_length=1, max_length=200)
    sortOrder: int = Field(default=0, ge=0)
    plannedStartDate: str
    plannedEndDate: str
    actualStartDate: Optional[str] = None
    actualEndDate: Optional[str] = None
    progressPercent: int = Field(default=0, ge=0, le=100)
    status: StatusLiteral = "Not Started"

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Phase name is required")
        return cleaned

    @field_validator("plannedStartDate")
    @classmethod
    def check_p_start(cls, v: str) -> str:
        return _validate_iso_required(v, "Planned Start Date")

    @field_validator("plannedEndDate")
    @classmethod
    def check_p_end(cls, v: str) -> str:
        return _validate_iso_required(v, "Planned End Date")

    @field_validator("actualStartDate", "actualEndDate")
    @classmethod
    def check_opt_dates(cls, v: Optional[str]) -> Optional[str]:
        return _validate_iso_optional(v)

    @model_validator(mode="after")
    def check_date_order(self) -> "PhaseIn":
        if parse_iso_date(self.plannedEndDate) < parse_iso_date(self.plannedStartDate):
            raise ValueError("Phase Planned End Date cannot be earlier than Planned Start Date")
        if self.actualStartDate and self.actualEndDate:
            if parse_iso_date(self.actualEndDate) < parse_iso_date(self.actualStartDate):
                raise ValueError("Phase Actual End Date cannot be earlier than Actual Start Date")
        return self


class MilestoneIn(BaseModel):
    id: Optional[str] = None
    name: str = Field(..., min_length=1, max_length=200)
    targetDate: str
    actualDate: Optional[str] = None
    isCompleted: bool = False

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Milestone name is required")
        return cleaned

    @field_validator("targetDate")
    @classmethod
    def check_target_date(cls, v: str) -> str:
        return _validate_iso_required(v, "Target Date")

    @field_validator("actualDate")
    @classmethod
    def check_actual_date(cls, v: Optional[str]) -> Optional[str]:
        return _validate_iso_optional(v)


class ProjectUpsertIn(BaseModel):
    projectCode: str = Field(..., min_length=1, max_length=64)
    projectName: str = Field(..., min_length=1, max_length=200)
    technology: TechnologyLiteral
    sbu: SbuLiteral
    clientEngagementId: Optional[str] = None
    clientEngagementName: Optional[str] = None
    chargingType: ChargingTypeLiteral
    projectOwner: str = Field(..., min_length=1, max_length=200)
    status: StatusLiteral
    ragHealth: RagLiteral
    plannedStartDate: str
    plannedEndDate: str
    actualStartDate: Optional[str] = None
    actualEndDate: Optional[str] = None
    progressPercent: int = Field(default=0, ge=0, le=100)
    remarks: Optional[str] = None
    phases: Optional[List[PhaseIn]] = None
    milestones: Optional[List[MilestoneIn]] = None

    @field_validator("projectCode", "projectName", "projectOwner")
    @classmethod
    def trim_required_str(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned

    @field_validator("plannedStartDate")
    @classmethod
    def check_p_start(cls, v: str) -> str:
        return _validate_iso_required(v, "Planned Start Date")

    @field_validator("plannedEndDate")
    @classmethod
    def check_p_end(cls, v: str) -> str:
        return _validate_iso_required(v, "Planned End Date")

    @field_validator("actualStartDate", "actualEndDate")
    @classmethod
    def check_opt_dates(cls, v: Optional[str]) -> Optional[str]:
        return _validate_iso_optional(v)

    @field_validator("remarks")
    @classmethod
    def trim_remarks(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        s = v.strip()
        if not s:
            return None
        if len(s) > REMARKS_MAX_LENGTH:
            raise ValueError("Remarks must be 1,000 characters or fewer.")
        return s

    @model_validator(mode="after")
    def check_business_rules(self) -> "ProjectUpsertIn":
        if not self.clientEngagementId and not (
            self.clientEngagementName and self.clientEngagementName.strip()
        ):
            raise ValueError("Client Engagement is required")
        if parse_iso_date(self.plannedEndDate) < parse_iso_date(self.plannedStartDate):
            raise ValueError("Planned End Date cannot be earlier than Planned Start Date")
        if self.actualStartDate and self.actualEndDate:
            if parse_iso_date(self.actualEndDate) < parse_iso_date(self.actualStartDate):
                raise ValueError("Actual End Date cannot be earlier than Actual Start Date")
        return self


__all__ = [
    "TECHNOLOGIES",
    "SBUS",
    "CHARGING_TYPES",
    "PROJECT_STATUSES",
    "RAG_HEALTHS",
    "EngagementIn",
    "PhaseIn",
    "MilestoneIn",
    "ProjectUpsertIn",
]
